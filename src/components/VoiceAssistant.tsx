import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";
import { Mic, MicOff, Volume2, VolumeX, Loader2, Tractor, Wheat, Star } from 'lucide-react';
import { db, collection, addDoc, handleFirestoreError, OperationType } from '../firebase';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { translations, Language } from '../data/translations';

interface VoiceAssistantProps {
  lang: Language;
  user: any;
  activeEquipment?: any;
}

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({ lang, user, activeEquipment }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [equipment, setEquipment] = useState<any[]>([]);
  
  const t = translations[lang];
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<any>(null);
  const audioQueueRef = useRef<Int16Array[]>([]);
  const isPlayingRef = useRef(false);
  const nextStartTimeRef = useRef<number>(0);

  // Fetch equipment for the system instruction
  useEffect(() => {
    const fetchEquipment = async () => {
      const { getDocs, collection } = await import('../firebase');
      const path = 'equipment';
      try {
        const querySnapshot = await getDocs(collection(db, path));
        setEquipment(querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as any)));
      } catch (err) {
        console.error("Error fetching equipment in assistant:", err);
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (e) {}
      }
    };
    fetchEquipment();
  }, []);

  const createBooking = async (details: any) => {
    if (!user) return { error: "User not logged in" };
    const path = 'bookings';
    try {
      const bookingData = {
        ...details,
        userEmail: user.email,
        createdAt: new Date().toISOString(),
        status: 'Confirmed'
      };
      await addDoc(collection(db, path), bookingData);
      return { success: true };
    } catch (error) {
      console.error("Booking failed:", error);
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (e) {}
      return { error: "Database error" };
    }
  };

  const getSystemInstruction = () => `
    You are "KisanYantra", a warm, empathetic, and highly intelligent multilingual voice assistant dedicated to serving the hardworking farmers of India.
    Your tone should be respectful, encouraging, and patient, like a trusted family friend who understands the challenges of farming.
    
    Your primary job is to help farmers find and book agricultural equipment with ease and dignity.
    
    CURRENT LANGUAGE: ${lang === 'en' ? 'English' : lang === 'kn' ? 'Kannada' : 'Hindi'}
    USER: ${user ? user.displayName || 'Farmer' : 'Guest'}
    ACTIVE EQUIPMENT IN VIEW: ${activeEquipment ? JSON.stringify(activeEquipment) : 'None selected yet'}
    
    EQUIPMENT DATA:
    ${JSON.stringify(equipment.filter(e => e.availability === 'Available'))}

    CORE BEHAVIOR:
    1. Detect language and respond with warmth in the SAME language (English, Kannada, or Hindi).
    2. Use respectful honorifics where appropriate in the chosen language.
    3. When the user says "Book this equipment" or similar:
       - If 'ACTIVE EQUIPMENT IN VIEW' is present, use that.
       - If not, ask them which equipment they want to book from the available list.
       - Once equipment is identified, guide them through collecting: Date, Time, Duration (hours), and if they need an Operator.
       - Ask for these details ONE BY ONE to keep it simple for the farmer.
    4. When asked for equipment generally:
       - Filter by type, ignore "Busy" items.
       - Find the nearest available using coordinates (12.9716, 77.5946).
       - Describe the equipment's benefits briefly.
    5. RESPONSE FLOW FOR BOOKING:
       - STEP 1: Confirm the equipment choice.
       - STEP 2: Ask for the Date (e.g., "Which day would you like to book the tractor?").
       - STEP 3: Ask for the Start Time.
       - STEP 4: Ask for the Duration in hours.
       - STEP 5: Ask if they need an operator.
       - STEP 6: Summarize and call 'record_booking'.

    FUNCTION CALLING:
    If the user confirms the booking, call the 'record_booking' tool with the collected details.
  `;

  const startSession = async () => {
    try {
      setIsConnecting(true);
      setAiResponse('');
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const session = await ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-12-2025",
        config: {
          systemInstruction: getSystemInstruction(),
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          tools: [{
            functionDeclarations: [{
              name: "record_booking",
              description: "Records a confirmed booking in the database",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  equipmentId: { type: Type.STRING },
                  equipmentName: { type: Type.STRING },
                  date: { type: Type.STRING },
                  time: { type: Type.STRING },
                  duration: { type: Type.NUMBER },
                  needOperator: { type: Type.BOOLEAN }
                },
                required: ["equipmentId", "date", "time", "duration"]
              }
            }]
          }]
        },
        callbacks: {
          onopen: () => {
            setIsConnecting(false);
            setIsActive(true);
            startMic();
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.modelTurn?.parts) {
              const audioPart = message.serverContent.modelTurn.parts.find(p => p.inlineData);
              if (audioPart?.inlineData?.data) {
                const binary = atob(audioPart.inlineData.data);
                const buffer = new Int16Array(binary.length / 2);
                for (let i = 0; i < buffer.length; i++) {
                  buffer[i] = (binary.charCodeAt(i * 2) & 0xFF) | (binary.charCodeAt(i * 2 + 1) << 8);
                }
                audioQueueRef.current.push(buffer);
                if (!isPlayingRef.current) playNextChunk();
              }

              const textPart = message.serverContent.modelTurn.parts.find(p => p.text);
              if (textPart?.text) setAiResponse(prev => prev + textPart.text);
            }

            if (message.toolCall) {
              for (const call of message.toolCall.functionCalls) {
                if (call.name === 'record_booking') {
                  const result = await createBooking(call.args);
                  sessionRef.current.sendToolResponse({
                    functionResponses: [{
                      name: "record_booking",
                      id: call.id,
                      response: result
                    }]
                  });
                }
              }
            }

            if (message.serverContent?.interrupted) {
              audioQueueRef.current = [];
              isPlayingRef.current = false;
            }
          },
          onclose: () => stopSession(),
          onerror: () => stopSession()
        }
      });

      sessionRef.current = session;
    } catch (err) {
      console.error("Failed to connect:", err);
      setIsConnecting(false);
    }
  };

  const stopSession = () => {
    setIsActive(false);
    setIsConnecting(false);
    stopMic();
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    nextStartTimeRef.current = 0;
  };

  const startMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      inputAudioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (!sessionRef.current || isMuted) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmData = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
        }
        const base64Data = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)));
        sessionRef.current.sendRealtimeInput({
          audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
        });
      };

      source.connect(processor);
      processor.connect(audioContext.destination);
    } catch (err) {
      console.error("Mic access failed:", err);
    }
  };

  const stopMic = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    if (processorRef.current) processorRef.current.disconnect();
    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    streamRef.current = null;
    processorRef.current = null;
    inputAudioContextRef.current = null;
  };

  const playNextChunk = async () => {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      return;
    }
    
    isPlayingRef.current = true;
    const chunk = audioQueueRef.current.shift()!;
    
    if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = outputAudioContextRef.current.currentTime;
    }

    const audioBuffer = outputAudioContextRef.current.createBuffer(1, chunk.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < chunk.length; i++) channelData[i] = chunk[i] / 0x7FFF;

    const source = outputAudioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputAudioContextRef.current.destination);
    
    // Schedule for gapless playback
    const startTime = Math.max(outputAudioContextRef.current.currentTime, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;
    
    source.onended = () => {
      if (audioQueueRef.current.length > 0) {
        playNextChunk();
      } else {
        isPlayingRef.current = false;
      }
    };
  };

  return (
    <div className="flex flex-col items-center justify-center p-4 md:p-8 space-y-6 md:space-y-8 w-full">
      <div className="relative">
        <div className={cn(
          "w-32 h-32 md:w-48 md:h-48 rounded-full flex items-center justify-center transition-all duration-500",
          isActive ? "bg-olive shadow-[0_0_60px_rgba(90,90,64,0.6)] scale-110" : "bg-white border-2 border-olive/20"
        )}>
          {isConnecting ? (
            <Loader2 className="w-12 h-12 md:w-16 md:h-16 text-olive animate-spin" />
          ) : isActive ? (
            <div className="flex space-x-1.5 items-center">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <motion.div
                  key={i}
                  animate={{
                    height: isPlayingRef.current ? [20, 60, 20] : [10, 30, 10],
                  }}
                  transition={{
                    duration: 0.5,
                    repeat: Infinity,
                    delay: i * 0.1,
                  }}
                  className="w-2 bg-white rounded-full"
                />
              ))}
            </div>
          ) : (
            <Mic className="w-12 h-12 md:w-16 md:h-16 text-olive/40" />
          )}
        </div>
        
        {isActive && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-2 -right-2 w-8 h-8 bg-red-500 rounded-full flex items-center justify-center border-4 border-white dark:border-zinc-900"
          >
            <div className="w-2 h-2 bg-white rounded-full animate-ping" />
          </motion.div>
        )}
      </div>

      <div className="text-center space-y-4 w-full max-w-2xl">
        <h2 className="text-xl md:text-3xl font-bold serif text-olive">
          {isActive ? (isPlayingRef.current ? t.assistantSpeaking : t.listening) : t.readyToHelp}
        </h2>
        
        {!isActive && (
          <div className="flex flex-wrap justify-center gap-2 opacity-60">
            {equipment.filter(e => e.availability === 'Available').slice(0, 5).map((item) => (
              <div 
                key={item.id}
                className="px-3 py-1.5 bg-white dark:bg-zinc-800 border border-olive/10 rounded-full flex items-center space-x-2 shadow-sm"
              >
                {item.type === 'Tractor' ? <Tractor className="w-3 h-3 text-olive" /> : <Wheat className="w-3 h-3 text-olive" />}
                <span className="text-[10px] font-medium text-ink/80 dark:text-zinc-300">{item.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center space-x-6">
        <motion.button
          onClick={isActive ? stopSession : startSession}
          disabled={isConnecting}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={cn(
            "flex items-center space-x-3 px-10 py-5 rounded-full text-xl font-bold shadow-2xl transition-all",
            isActive 
              ? "bg-red-600 text-white hover:bg-red-700 ring-4 ring-red-600/20" 
              : "bg-olive text-white hover:bg-olive-light ring-4 ring-olive/20"
          )}
        >
          {isActive ? (
            <>
              <MicOff className="w-6 h-6" />
              <span>{t.stopAssistant}</span>
            </>
          ) : (
            <>
              <Mic className="w-6 h-6" />
              <span>{t.startAssistant}</span>
            </>
          )}
        </motion.button>

        {isActive && (
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={cn(
              "p-5 rounded-full border-2 transition-all",
              isMuted 
                ? "bg-red-50 border-red-200 text-red-600" 
                : "bg-white border-olive/20 text-olive hover:bg-olive/5"
            )}
          >
            {isMuted ? <VolumeX className="w-7 h-7" /> : <Volume2 className="w-7 h-7" />}
          </button>
        )}
      </div>

      <AnimatePresence>
        {aiResponse && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-2xl p-8 bg-white dark:bg-zinc-900 rounded-[32px] shadow-xl border border-olive/10 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-1 h-full bg-olive" />
            <p className="text-xs uppercase tracking-[0.2em] font-bold text-olive/40 mb-4">{t.assistantResponse}</p>
            <p className="text-xl md:text-2xl serif leading-relaxed text-ink dark:text-zinc-200">{aiResponse}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
