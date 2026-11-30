import React from 'react';

const ONE = 'M136.876,1274.753l0,-1060.9l-130.184,0l0,-205.962l347.804,0l0,1266.862l-217.62,0Z';
const FOUR = 'M849.971,1274.753l0,-375.007l-398.323,0l0,-136.013l1.943,-64.12l400.266,-693.665l215.677,0l0,687.836l97.152,0l0,205.962l-97.152,0l0,375.007l-219.564,0Zm-147.671,-580.969l147.671,0l0,-250.652l-71.892,124.355l-75.779,126.298Z';

const Mark: React.FC<{ className: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 1174 1281" aria-hidden="true" focusable="false">
        <path d={ONE} />
        <path d={FOUR} />
    </svg>
);

/**
 * Logo "14" do Zona 14. Fica branco no tema escuro (quase preto no claro) e,
 * ao passar o mouse, o verde-limão preenche o número de baixo para cima.
 * O efeito responde ao hover do próprio logo ou de um elemento pai com a classe z14-logo-host.
 */
const Z14Logo: React.FC<{ className?: string; label?: string }> = ({ className = '', label }) => (
    <span className={`z14-mark ${className}`} role={label ? 'img' : undefined} aria-label={label}>
        <Mark className="z14-mark-base" />
        <Mark className="z14-mark-fill" />
    </span>
);

export default Z14Logo;