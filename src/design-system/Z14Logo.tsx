import React from 'react';

/**
 * Logo do Zona 14: o favicon (quadrado lima com o "14"), em public/zona14-logo.png.
 * Segue a forma-mãe do design system (classe z-logo, raio de 30%).
 */
const Z14Logo: React.FC<{ size?: number; className?: string; label?: string }> = ({ size = 42, className = '', label }) => (
    <span className={`z-logo ${className}`} style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label}>
        <img src="/zona14-logo.png" alt="" width={size} height={size} draggable={false} />
    </span>
);

export default Z14Logo;
