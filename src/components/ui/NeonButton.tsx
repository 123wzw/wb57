import React from 'react';
import { COLORS } from '../../../shared/constants';

interface NeonButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'success' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}

export const NeonButton: React.FC<NeonButtonProps> = ({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  className = '',
}) => {
  const colors: Record<string, string> = {
    primary: COLORS.PRIMARY,
    secondary: COLORS.SECONDARY,
    success: COLORS.SUCCESS,
    danger: COLORS.DANGER,
  };

  const sizes: Record<string, string> = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg',
  };

  const color = colors[variant];

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        relative rounded-lg font-bold transition-all duration-300
        ${sizes[size]}
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}
        ${className}
      `}
      style={{
        background: `${color}10`,
        border: `2px solid ${color}`,
        color: color,
        fontFamily: "'Orbitron', monospace",
        boxShadow: `0 0 15px ${color}40, inset 0 0 15px ${color}10`,
        textShadow: `0 0 10px ${color}60`,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.boxShadow = `0 0 30px ${color}80, inset 0 0 20px ${color}20`;
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          e.currentTarget.style.boxShadow = `0 0 15px ${color}40, inset 0 0 15px ${color}10`;
        }
      }}
    >
      {children}
    </button>
  );
};
