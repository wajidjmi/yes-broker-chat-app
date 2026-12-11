import { useEffect, useState } from 'react';

/** Value tab badle jab user ruk jaaye (search box: har keystroke pe API call nahi) */
export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}
