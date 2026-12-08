import { createContext, useContext, useState, useEffect } from 'react';

const CarCaptchaContext = createContext();

export function CarCaptchaProvider({ children }) {
  const [isCaptchaOpen, setIsCaptchaOpen] = useState(false);
  const [captchaFilter, setCaptchaFilter] = useState(() => {
    try {
      const saved = localStorage.getItem('autovault_captcha_filter');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const openCaptcha = () => setIsCaptchaOpen(true);
  const closeCaptcha = () => setIsCaptchaOpen(false);

  const applyCaptchaFilter = (filterData) => {
    // filterData: { carIds: number[], challengeId: string, challengeLabel: string, category?: string }
    setCaptchaFilter(filterData);
    try {
      if (filterData) {
        localStorage.setItem('autovault_captcha_filter', JSON.stringify(filterData));
      } else {
        localStorage.removeItem('autovault_captcha_filter');
      }
    } catch (e) {
      console.error('Failed to save captcha filter to localStorage:', e);
    }
  };

  const clearCaptchaFilter = () => {
    setCaptchaFilter(null);
    try {
      localStorage.removeItem('autovault_captcha_filter');
    } catch (e) {
      console.error('Failed to remove captcha filter from localStorage:', e);
    }
  };

  return (
    <CarCaptchaContext.Provider
      value={{
        isCaptchaOpen,
        openCaptcha,
        closeCaptcha,
        captchaFilter,
        applyCaptchaFilter,
        clearCaptchaFilter,
      }}
    >
      {children}
    </CarCaptchaContext.Provider>
  );
}

export function useCarCaptcha() {
  const context = useContext(CarCaptchaContext);
  if (!context) {
    throw new Error('useCarCaptcha must be used within a CarCaptchaProvider');
  }
  return context;
}
