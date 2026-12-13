import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'espresso';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
}) => {
  const variantStyles = {
    default: 'bg-[#F5EFE6] text-[#5D4037] border-[#D6C7B2]',
    espresso: 'bg-[#3E2723]/10 text-[#3E2723] border-[#3E2723]/20 font-semibold',
    success: 'bg-teal-50 text-teal-800 border-teal-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-[#FDF2F0] text-[#B84A39] border-[#F2CFC9]',
    info: 'bg-[#F5EFE6] text-[#8D5B4C] border-[#E6DDD0]',
    neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  };

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${variantStyles[variant]} ${sizeStyles[size]}`}
    >
      {children}
    </span>
  );
};

export const getStatusBadge = (status: string) => {
  const label = status.replace(/_/g, ' ');
  switch (status) {
    case 'CONVERTED':
    case 'ACTIVE':
    case 'REVENUE':
    case 'PAID':
    case 'SALARY':
    case 'BONUS':
    case 'IN_STOCK':
      return <Badge variant="success">{label}</Badge>;
    case 'ADMIN':
    case 'DAILY_WAGE':
    case 'PIECE_RATE':
      return <Badge variant="espresso">{label}</Badge>;
    case 'IN_PROGRESS':
    case 'ADVANCE':
    case 'PARTIAL':
    case 'LOW_STOCK':
      return <Badge variant="warning">{label}</Badge>;
    case 'NEW':
      return <Badge variant="info">{label}</Badge>;
    case 'EXPENSE':
    case 'INACTIVE':
    case 'DEDUCTION':
    case 'PENDING':
    case 'OUT_OF_STOCK':
      return <Badge variant="danger">{label}</Badge>;
    case 'CLOSED':
    case 'STAFF':
    default:
      return <Badge variant="neutral">{label}</Badge>;
  }
};
