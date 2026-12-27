import { Link } from 'react-router-dom';

export function Logo() {
  return (
    <Link to="/dashboard" className="font-display text-xl font-bold">
      DrinkWise
    </Link>
  );
}
