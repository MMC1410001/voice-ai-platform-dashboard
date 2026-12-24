import { CallLog, DashboardMetrics, CallVolumeData, BookingsData, KnowledgeItem, Property } from '../types';

export const mockMetrics: DashboardMetrics = {
  totalCalls: 1247,
  bookings: 89,
  averageCallTime: 4.2,
  successRate: 87.5,
};

export const mockCallVolumeData: CallVolumeData[] = [
  { time: '00:00', calls: 2 },
  { time: '02:00', calls: 1 },
  { time: '04:00', calls: 0 },
  { time: '06:00', calls: 3 },
  { time: '08:00', calls: 12 },
  { time: '10:00', calls: 18 },
  { time: '12:00', calls: 25 },
  { time: '14:00', calls: 22 },
  { time: '16:00', calls: 19 },
  { time: '18:00', calls: 15 },
  { time: '20:00', calls: 8 },
  { time: '22:00', calls: 5 },
];

export const mockBookingsData: BookingsData[] = [
  { date: 'Mon', bookings: 12 },
  { date: 'Tue', bookings: 15 },
  { date: 'Wed', bookings: 8 },
  { date: 'Thu', bookings: 22 },
  { date: 'Fri', bookings: 18 },
  { date: 'Sat', bookings: 25 },
  { date: 'Sun', bookings: 14 },
];

export const mockCallLogs: CallLog[] = [
  {
    session_id: 'sess_001',
    uid: 'user_001',
    phone_number: '+1-555-0123',
    duration: 240,
    start_time: '2025-01-09T10:30:00Z',
    end_time: '2025-01-09T10:34:00Z',
    transcript: [
      {
        id: '1',
        role: 'assistant',
        content: 'Hello! Thank you for calling Acmevoice Real Estate. My name is Acmevoice, and I\'m here to help you find your perfect home. How can I assist you today?',
        timestamp: '2025-01-09T10:30:05Z'
      },
      {
        id: '2',
        role: 'user',
        content: 'Hi, I\'m looking for a 3-bedroom house in the downtown area. What do you have available?',
        timestamp: '2025-01-09T10:30:15Z'
      },
      {
        id: '3',
        role: 'assistant',
        content: 'Great! I have several beautiful 3-bedroom properties in the downtown area. Let me share a few options with you. We have a stunning modern home at 123 Oak Street with 3 bedrooms, 2.5 bathrooms, and a gorgeous kitchen. There\'s also a charming Victorian-style house at 456 Maple Avenue. Would you like me to schedule a viewing for either of these properties?',
        timestamp: '2025-01-09T10:30:45Z'
      },
      {
        id: '4',
        role: 'user',
        content: 'The Oak Street property sounds interesting. Can you tell me more about the price and schedule a viewing?',
        timestamp: '2025-01-09T10:31:20Z'
      },
      {
        id: '5',
        role: 'assistant',
        content: 'Absolutely! The property at 123 Oak Street is listed at $485,000. It features an open floor plan, updated appliances, and a beautiful backyard. I can schedule a viewing for you this weekend. Would Saturday at 2 PM or Sunday at 11 AM work better for you?',
        timestamp: '2025-01-09T10:31:50Z'
      }
    ],
    summary: 'Customer inquiry about 3-bedroom homes in downtown area. Interested in 123 Oak Street property ($485,000). Viewing scheduled for weekend.'
  },
  {
    session_id: 'sess_002',
    uid: 'user_002',
    phone_number: '+1-555-0124',
    duration: 180,
    start_time: '2025-01-09T11:15:00Z',
    end_time: '2025-01-09T11:18:00Z',
    transcript: [
      {
        id: '1',
        role: 'assistant',
        content: 'Hello! This is Acmevoice from Acmevoice Real Estate. How can I help you today?',
        timestamp: '2025-01-09T11:15:05Z'
      },
      {
        id: '2',
        role: 'user',
        content: 'I saw your listing for the apartment on Pine Street. Is it still available?',
        timestamp: '2025-01-09T11:15:12Z'
      },
      {
        id: '3',
        role: 'assistant',
        content: 'Yes! The apartment at 789 Pine Street is still available. It\'s a beautiful 2-bedroom, 1-bathroom unit with hardwood floors and a balcony overlooking the park. The rent is $2,200 per month. Would you like to schedule a viewing?',
        timestamp: '2025-01-09T11:15:30Z'
      }
    ],
    summary: 'Inquiry about Pine Street apartment listing. Customer interested in viewing the 2-bedroom unit ($2,200/month).'
  }
];

export const mockKnowledgeBase: KnowledgeItem[] = [
  {
    id: '1',
    title: 'Company Overview',
    content: 'Acmevoice Real Estate has been serving the community for over 15 years, specializing in residential and commercial properties. We pride ourselves on personalized service and deep market knowledge.',
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-05T00:00:00Z'
  },
  {
    id: '2',
    title: 'Financing Options',
    content: 'We work with multiple lenders to offer competitive financing options including FHA loans, conventional mortgages, and first-time buyer programs. Our mortgage specialists can help you get pre-approved.',
    createdAt: '2025-01-02T00:00:00Z',
    updatedAt: '2025-01-02T00:00:00Z'
  },
  {
    id: '3',
    title: 'Home Inspection Process',
    content: 'All our listings come with detailed inspection reports. We recommend professional inspections for all purchases and can recommend trusted local inspectors.',
    createdAt: '2025-01-03T00:00:00Z',
    updatedAt: '2025-01-03T00:00:00Z'
  }
];
