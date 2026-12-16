type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "outline" | "ghost";
};

const Button = ({ children, variant = "solid", className = "", ...props }: ButtonProps) => {
  const base = "btn " + variant;
  return (
    <button {...props} className={`${base} ${className}`}>
      {children}
    </button>
  );
};

export default Button;