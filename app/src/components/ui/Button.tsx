import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';
import { cva } from 'class-variance-authority';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'mac-primary-btn text-app-accent-contrast hover:brightness-105 border-transparent font-semibold',
  secondary: 'bg-app-surface text-app-text border-app-border hover:bg-app-surface-raised hover:border-app-border-strong shadow-[0_1px_1px_rgba(0,0,0,0.04)]',
  ghost: 'bg-transparent text-app-text-secondary border-transparent hover:bg-app-hover hover:text-app-text',
  danger: 'bg-app-danger/10 text-app-text border-app-danger/20 hover:bg-app-danger/18 hover:border-app-danger/35 [&_svg]:text-app-danger',
};

const buttonSizes: Record<ButtonSize, string> = {
  xs: 'h-7 gap-1.5 px-2.5 text-badge',
  sm: 'h-[30px] gap-1.5 px-2.5 text-ui',
  md: 'h-8 gap-1.5 px-3 text-ui',
  lg: 'h-9 gap-2 px-3.5 text-ui',
};

const buttonStyles = cva('quiet-control inline-flex shrink-0 cursor-pointer items-center justify-center border font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45', {
  variants: { variant: buttonVariants, size: buttonSizes },
  defaultVariants: { variant: 'secondary', size: 'md' },
});

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'secondary', size = 'md', leadingIcon, trailingIcon, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        buttonStyles({ variant, size }),
        className,
      )}
      {...props}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
});
