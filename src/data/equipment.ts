/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Equipment {
  id: string;
  name: string;
  type: string;
  price: number;
  rating: number;
  availability: 'Available' | 'Busy';
  lat: number;
  lng: number;
  image: string;
}

export const equipmentData: Equipment[] = [
  {
    id: '1',
    name: 'Mahindra 575 DI',
    type: 'Tractor',
    price: 650,
    rating: 4.6,
    availability: 'Available',
    lat: 12.9800,
    lng: 77.6000,
    image: 'https://picsum.photos/seed/tractor1/400/300'
  },
  {
    id: '2',
    name: 'John Deere 5050 D',
    type: 'Tractor',
    price: 700,
    rating: 4.8,
    availability: 'Available',
    lat: 12.9500,
    lng: 77.5800,
    image: 'https://picsum.photos/seed/tractor2/400/300'
  },
  {
    id: '3',
    name: 'Kubota MU4501',
    type: 'Tractor',
    price: 600,
    rating: 4.4,
    availability: 'Busy',
    lat: 12.9600,
    lng: 77.5700,
    image: 'https://picsum.photos/seed/tractor3/400/300'
  },
  {
    id: '4',
    name: 'Swaraj 855 FE',
    type: 'Tractor',
    price: 680,
    rating: 4.7,
    availability: 'Available',
    lat: 13.0000,
    lng: 77.6200,
    image: 'https://picsum.photos/seed/tractor4/400/300'
  },
  {
    id: '5',
    name: 'Massey Ferguson 241 DI',
    type: 'Tractor',
    price: 630,
    rating: 4.5,
    availability: 'Available',
    lat: 12.9400,
    lng: 77.5500,
    image: 'https://picsum.photos/seed/tractor5/400/300'
  },
  {
    id: '6',
    name: 'New Holland 3630',
    type: 'Harvester',
    price: 1500,
    rating: 4.9,
    availability: 'Available',
    lat: 12.9900,
    lng: 77.6100,
    image: 'https://picsum.photos/seed/harvester1/400/300'
  },
  {
    id: '7',
    name: 'Sonalika Tiger 50',
    type: 'Tractor',
    price: 620,
    rating: 4.3,
    availability: 'Available',
    lat: 12.9200,
    lng: 77.5400,
    image: 'https://picsum.photos/seed/tractor6/400/300'
  },
  {
    id: '8',
    name: 'Escorts Powertrac 439',
    type: 'Tractor',
    price: 580,
    rating: 4.2,
    availability: 'Available',
    lat: 12.9100,
    lng: 77.5300,
    image: 'https://picsum.photos/seed/tractor7/400/300'
  },
  {
    id: '9',
    name: 'Kartar 4000',
    type: 'Harvester',
    price: 1800,
    rating: 4.7,
    availability: 'Available',
    lat: 13.0100,
    lng: 77.6300,
    image: 'https://picsum.photos/seed/harvester2/400/300'
  },
  {
    id: '10',
    name: 'Preet 987',
    type: 'Harvester',
    price: 1650,
    rating: 4.6,
    availability: 'Available',
    lat: 12.9300,
    lng: 77.5600,
    image: 'https://picsum.photos/seed/harvester3/400/300'
  }
];
