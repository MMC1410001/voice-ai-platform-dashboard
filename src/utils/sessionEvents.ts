// Utility to trigger session end events for immediate data refresh

export const triggerSessionEnd = () => {
  // Dispatch custom event to notify components that a session has ended
  const event = new CustomEvent('sessionEnded', {
    detail: { timestamp: Date.now() }
  });
  window.dispatchEvent(event);
  console.log('Session end event triggered');
};

// Call this function when a user leaves/ends a conversation with an agent
export const onSessionEnd = () => {
  triggerSessionEnd();
};