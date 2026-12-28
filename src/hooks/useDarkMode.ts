import { useCallback, useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';

export const useDarkMode = () => {
  const [isDark, setIsDark] = useLocalStorage('weather-dashboard-theme', false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((current) => !current);
  }, [setIsDark]);

  return {
    isDark,
    toggleTheme,
  };
};
