import { useEffect, useState } from 'react';

/** The current time in milliseconds, refreshed every `interval`: for clocks and "how long ago". */
export function useNow(interval = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}
