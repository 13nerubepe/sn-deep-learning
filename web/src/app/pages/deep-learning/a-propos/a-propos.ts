import { Component, OnInit, inject, signal } from '@angular/core';
import { PercentPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';

import { InfoClassification } from '@/app/models/deep-learning-model';
import { DeepLearningService } from '@/app/pages/service/service/deep-learning-service';
import { AppConstantRoute } from '@/app/constants';

// Page d'accueil : présentation du projet Deep Learning (sujet, modules, démarche, technologies)
@Component({
    selector: 'app-a-propos',
    standalone: true,
    imports: [PercentPipe, RouterLink, ButtonDirective],
    templateUrl: './a-propos.html',
    styleUrl: './a-propos.scss'
})
export class AProposComponent implements OnInit {
    private service = inject(DeepLearningService);

    info = signal<InfoClassification | null>(null);           // modèle retenu (si l'API ML répond)
    readonly routes = AppConstantRoute;
    readonly depot = 'https://github.com/13nerubepe/sn-deep-learning';

    // Photos de chaque maladie après nettoyage des doublons (train + test, notebook 1 étape 18)
    readonly repartition = (() => {
        const brut = [{ nom: 'Warts', n: 284 }, { nom: 'Tinea', n: 156 }, { nom: 'Vascular Tumors', n: 135 }, { nom: 'Vasculitis', n: 16 }, { nom: 'Urticaria', n: 5 }];
        const total = brut.reduce((a, b) => a + b.n, 0);
        return brut.map((m, i) => ({ ...m, pct: (100 * m.n) / total, teinte: 100 - i * 17 }));
    })();
    readonly totalPhotos = this.repartition.reduce((a, b) => a + b.n, 0);

    // Illustration de la loupe : une grille de pixels colorés comme une carte Grad-CAM
    readonly pixels = this.grilleGradcam(15);

    // Étapes du module 1 (notebook 1)
    readonly etapesClassification = [
        { titre: 'Explorer', texte: '5 maladies, 622 photos, dont une maladie très rare (Urticaria : 5 photos).' },
        { titre: 'Nettoyer', texte: 'Doublons retirés par empreinte MD5, y compris entre train et test.' },
        { titre: 'Équilibrer', texte: 'Suréchantillonnage des maladies rares, vérifié par un graphique avant / après.' },
        { titre: 'Comparer 9 CNN', texte: 'Un CNN fait maison et 8 CNN pré-entraînés, puis validation croisée.' },
        { titre: 'Choisir', texte: 'Règle ISIC : accuracy équilibrée (moyenne des rappels), puis AUC.' },
        { titre: 'Expliquer', texte: 'Test final, rappel de chaque maladie et Grad-CAM.' }
    ];

    // Étapes du module 2 (notebook 2)
    readonly etapesPrevision = [
        { titre: 'Données', texte: 'Cours de clôture de Merck (MRK) depuis 2015, Yahoo Finance.' },
        { titre: 'Modèle', texte: 'NeuralProphet : 60 jours observés pour prévoir 20 jours ouvrés.' },
        { titre: 'Contrôle', texte: 'Backtest sur les 20 derniers jours connus, face à une référence naïve.' }
    ];

    readonly technologies = ['Python', 'PyTorch', 'torchvision', 'scikit-learn', 'NeuralProphet', 'yfinance', 'FastAPI', 'Angular', 'PrimeNG', 'Tailwind CSS'];

    ngOnInit(): void {
        this.service.getInfoClassification().subscribe({ next: (info) => this.info.set(info), error: () => this.info.set(null) });
    }

    nomModele(nom: string): string {
        const noms: Record<string, string> = {
            simple_cnn: 'CNN fait maison', mobilenet_v3_small: 'MobileNet-V3 Small', mobilenet_v3_large: 'MobileNet-V3 Large',
            shufflenet_v2: 'ShuffleNet-V2', regnet_y_400mf: 'RegNet-Y 400MF', efficientnet_b0: 'EfficientNet-B0',
            resnet18: 'ResNet-18', resnet50: 'ResNet-50', densenet121: 'DenseNet-121'
        };
        return noms[nom] ?? nom;
    }

    // Grille n x n : intensité forte autour de deux « zones regardées » (comme une carte Grad-CAM)
    private grilleGradcam(n: number) {
        const zones = [{ x: 0.58, y: 0.42, r: 0.2, f: 1 }, { x: 0.32, y: 0.66, r: 0.13, f: 0.55 }];
        const cellules: { x: number; y: number; t: number; d: number }[] = [];
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const cx = (j + 0.5) / n, cy = (i + 0.5) / n;
                let t = 0;
                for (const z of zones) t += z.f * Math.exp(-((cx - z.x) ** 2 + (cy - z.y) ** 2) / (2 * z.r ** 2));
                const bruit = ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1 + 1) % 1;   // texture stable
                cellules.push({ x: j * (100 / n), y: i * (100 / n), t: Math.min(1, t * 0.9 + bruit * 0.12), d: (i + j) * 18 });
            }
        }
        return cellules;
    }
}
