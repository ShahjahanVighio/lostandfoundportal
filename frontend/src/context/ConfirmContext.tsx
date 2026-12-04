import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialog, setDialog] = useState<ConfirmState | null>(null);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setDialog({ ...options, resolve });
    });
  }, []);

  const handleClose = useCallback(
    (result: boolean) => {
      setDialog((prev) => {
        if (prev) prev.resolve(result);
        return null;
      });
    },
    [],
  );

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, handleClose]);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {dialog && (
        <div
          className="ig-confirm-backdrop"
          onClick={() => handleClose(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="ig-confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="p-4">
              <h5 className="fw-bold mb-1" style={{ fontSize: '1.08rem' }}>
                {dialog.title}
              </h5>
              {dialog.message && (
                <p className="mb-0 small" style={{ color: 'var(--fb-text-muted)' }}>
                  {dialog.message}
                </p>
              )}
            </div>

            <button
              type="button"
              className="ig-confirm-btn fw-bold"
              style={{
                color: dialog.variant === 'primary' ? 'var(--fb-blue)' : '#ed4956',
              }}
              onClick={() => handleClose(true)}
            >
              {dialog.confirmText || 'Confirm'}
            </button>
            <button
              type="button"
              className="ig-confirm-btn"
              style={{ color: 'var(--fb-text)' }}
              onClick={() => handleClose(false)}
            >
              {dialog.cancelText || 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmProvider');
  return ctx.confirm;
};
