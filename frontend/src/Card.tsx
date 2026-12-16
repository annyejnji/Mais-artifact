import type { ReactNode } from "react";

type CardProps = {
  title: string | ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

const Card = ({ title, actions, children }: CardProps) => (
  <div className="card">
    <div className="card-head">
      {typeof title === "string" ? <h3>{title}</h3> : <div>{title}</div>}
      {actions && <div>{actions}</div>}
    </div>
    {children}
  </div>
);

export default Card;
