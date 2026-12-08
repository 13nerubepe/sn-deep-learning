import { Component } from '@angular/core';

// Illustration : une loupe de dermatoscope qui montre une carte de chaleur Grad-CAM
@Component({
    selector: 'app-loupe-gradcam',
    standalone: true,
    template: `
        <svg viewBox="0 0 120 120" role="img" aria-labelledby="dp-loupe-titre">
            <title id="dp-loupe-titre">Une loupe de dermatoscope montrant une carte de chaleur Grad-CAM sur la peau</title>
            <defs>
                <clipPath id="dp-lentille"><circle cx="60" cy="60" r="44" /></clipPath>
            </defs>
            <circle cx="60" cy="60" r="57" fill="none" stroke="var(--surface-border)" stroke-width="1.5" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--text-color)" stroke-opacity="0.85" stroke-width="5" />
            @for (a of graduations; track a) {
                <line x1="60" y1="2.5" x2="60" y2="7" stroke="var(--text-color-secondary)" stroke-width="1" [attr.transform]="'rotate(' + a + ' 60 60)'" />
            }
            <g clip-path="url(#dp-lentille)">
                <rect x="16" y="16" width="88" height="88" fill="#f4d9c8" />
                @for (p of pixels; track $index) {
                    <rect class="cellule" [attr.x]="16 + p.x * 0.88" [attr.y]="16 + p.y * 0.88" width="5.6" height="5.6"
                          fill="var(--p-primary-600)" [attr.fill-opacity]="p.t * 0.92" [style.animation-delay.ms]="p.d" />
                }
                <circle cx="60" cy="60" r="44" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="6" />
            </g>
            <line x1="60" y1="22" x2="60" y2="30" stroke="#fff" stroke-width="1.2" />
            <line x1="60" y1="90" x2="60" y2="98" stroke="#fff" stroke-width="1.2" />
            <line x1="22" y1="60" x2="30" y2="60" stroke="#fff" stroke-width="1.2" />
            <line x1="90" y1="60" x2="98" y2="60" stroke="#fff" stroke-width="1.2" />
        </svg>
    `,
    styles: `
        :host { display: block; }
        svg { display: block; width: 100%; height: auto; overflow: visible; }
        .cellule { animation: chauffe 900ms ease-out both; }
        @keyframes chauffe { from { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .cellule { animation: none; } }
    `
})
export class LoupeGradcamComponent {
    readonly graduations = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
    readonly pixels = LoupeGradcamComponent.grille(15);

    // Grille n x n : intensité forte autour de deux « zones regardées » par le réseau
    private static grille(n: number) {
        const zones = [{ x: 0.58, y: 0.42, r: 0.2, f: 1 }, { x: 0.32, y: 0.66, r: 0.13, f: 0.55 }];
        const cellules: { x: number; y: number; t: number; d: number }[] = [];
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const cx = (j + 0.5) / n, cy = (i + 0.5) / n;
                let t = 0;
                for (const z of zones) t += z.f * Math.exp(-((cx - z.x) ** 2 + (cy - z.y) ** 2) / (2 * z.r ** 2));
                const bruit = ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1 + 1) % 1;
                cellules.push({ x: j * (100 / n), y: i * (100 / n), t: Math.min(1, t * 0.9 + bruit * 0.12), d: (i + j) * 18 });
            }
        }
        return cellules;
    }
}
