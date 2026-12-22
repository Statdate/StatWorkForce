import Image from "next/image";
import logo from "../app/(staffing)/stat-workforce-stacked-logo.png";
import styles from "./brand-logo.module.css";

export function BrandLogo({ className = "", alt = "Stat Workforce" }) {
  return (
    <span className={`${styles.mark} ${className}`}>
      <Image src={logo} alt={alt} unoptimized />
    </span>
  );
}
