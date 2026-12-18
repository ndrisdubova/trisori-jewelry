import { useEffect, useState } from 'react';

// Re-renders every `interval` ms so simulated order statuses stay current.
export default function useNow(interval = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}
