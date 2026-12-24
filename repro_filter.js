
// Mock data and functions from callDataSlice.ts

const filterDataByDateRange = (callData, fromDate, toDate) => {
    const from = new Date(fromDate);
    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999);

    console.log(`Filtering from ${from.toISOString()} to ${to.toISOString()}`);

    return callData.filter(call => {
        const callDate = new Date(call.started_at);
        // console.log(`Checking call ${call.session_id} at ${callDate.toISOString()}: ${callDate >= from && callDate <= to}`);
        return callDate >= from && callDate <= to;
    });
};

const calculateMetrics = (callData) => {
    const bookings = callData.filter(call => call.is_booking).length;
    return { bookings };
};

const generateBookingsData = (callData) => {
    const dailyData = {
        'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0, 'Sun': 0
    };

    callData.forEach(call => {
        const startTime = new Date(call.started_at);
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const dayName = dayNames[startTime.getDay()];
        if (call.is_booking) {
            dailyData[dayName] += 1;
        }
    });

    return Object.entries(dailyData).map(([date, bookings]) => ({ date, bookings }));
};

// Mock Data
const calls = [
    { session_id: '1', started_at: '2025-01-01T10:00:00Z', is_booking: true }, // Wed
    { session_id: '2', started_at: '2025-01-02T10:00:00Z', is_booking: true }, // Thu
    { session_id: '3', started_at: '2025-01-08T10:00:00Z', is_booking: true }, // Wed next week
    { session_id: '4', started_at: '2025-01-09T10:00:00Z', is_booking: false }, // Thu next week
];

console.log('--- Test 1: Full Range ---');
// Filter covering all
let filtered = filterDataByDateRange(calls, '2025-01-01', '2025-01-10');
console.log('Filtered Count:', filtered.length); // Should be 4
console.log('Metrics:', calculateMetrics(filtered)); // Bookings should be 3
console.log('Bookings Data:', generateBookingsData(filtered));
// Wed: 2 (1 + 1), Thu: 1

console.log('\n--- Test 2: Specific Date (Jan 1) ---');
filtered = filterDataByDateRange(calls, '2025-01-01', '2025-01-01');
console.log('Filtered Count:', filtered.length); // Should be 1 (ID 1)
console.log('Metrics:', calculateMetrics(filtered)); // Bookings should be 1
console.log('Bookings Data:', generateBookingsData(filtered));
// Wed: 1, others 0

console.log('\n--- Test 3: Specific Date Range (Jan 1-2) ---');
filtered = filterDataByDateRange(calls, '2025-01-01', '2025-01-02');
console.log('Filtered Count:', filtered.length); // Should be 2
console.log('Metrics:', calculateMetrics(filtered)); // Bookings should be 2
