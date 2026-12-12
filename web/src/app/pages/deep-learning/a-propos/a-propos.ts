import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AppConstantRoute } from '@/app/constants';
import { InfoClassification, PrevisionAction } from '@/app/models/deep-learning-model';
import { DeepLearningService } from '@/app/pages/service/service/deep-learning-service';
import { LoupeGradcamComponent } from './loupe-gradcam';

// Page d'accueil, présentée comme un site produit : les deux modules, avec de vraies données
// (modèle CNN retenu, dernière prévision Merck publiée), la méthode et un appel à l'action.
@Component({
    selector: 'app-a-propos',
    standalone: true,
    imports: [RouterLink, LoupeGradcamComponent, DecimalPipe, PercentPipe],
    templateUrl: './a-propos.html',
    styleUrl: './a-propos.scss'
})
export class AProposComponent implements OnInit {
    private service = inject(DeepLearningService);
    readonly routes = AppConstantRoute;

    info = signal<InfoClassification | null>(null);           // modèle CNN retenu (si l'API répond)
    prevision = signal<PrevisionAction | null>(null);         // dernière prévision publiée (fichier statique)

    // Engagements de méthode, communs aux deux notebooks
    readonly methode = [
        { icone: 'pi pi-sliders-h', titre: 'Un réglage à la fois', texte: "Chaque expérience ne change qu'un facteur : on sait exactement d'où vient le gain." },
        { icone: 'pi pi-lock', titre: 'Le test reste sous scellés', texte: "Le jeu de test n'est utilisé qu'une seule fois, à la toute fin, pour la note finale." },
        { icone: 'pi pi-sync', titre: 'Validation croisée', texte: 'Les deux meilleures configurations sont rejugées sur 5 plis, avec un test statistique apparié.' },
        { icone: 'pi pi-history', titre: 'Backtest honnête', texte: 'La prévision est comparée à une référence naïve sur les 20 dernières séances connues.' }
    ];

    // Étapes d'une prédiction, dans l'ordre
    readonly etapes = [
        { titre: 'Vous déposez une photo', texte: "Une photo nette de la lésion, au format JPG ou PNG. Elle est mise à l'échelle 224 × 224, comme pendant l'entraînement." },
        { titre: 'Le CNN calcule les probabilités', texte: 'Un réseau pré-entraîné sur ImageNet puis affiné sur la peau donne la probabilité de chaque maladie.' },
        { titre: 'Vous voyez la réponse et ses limites', texte: 'Grad-CAM montre les zones regardées ; sous le seuil de confiance, l’image est signalée « à vérifier par un médecin ».' }
    ];

    // ---------- Aperçu de la prévision : 120 dernières séances + 20 séances prévues ----------
    readonly largeur = 560;
    readonly hauteur = 220;

    private points = computed(() => {
        const p = this.prevision();
        if (!p) return null;
        const hist = p.historique.slice(-120).map((h) => h.prix);
        const prev = p.previsions.map((v) => v.prix);
        const bas = p.previsions.map((v) => v.borne_basse ?? v.prix);
        const haut = p.previsions.map((v) => v.borne_haute ?? v.prix);
        const tous = [...hist, ...bas, ...haut];
        const min = Math.min(...tous), max = Math.max(...tous);
        const n = hist.length + prev.length;
        const x = (i: number) => (i / (n - 1)) * this.largeur;
        const y = (v: number) => this.hauteur - 12 - ((v - min) / (max - min || 1)) * (this.hauteur - 24);
        return { hist, prev, bas, haut, x, y, debut: hist.length - 1 };
    });

    traceHistorique = computed(() => {
        const p = this.points();
        return p ? p.hist.map((v, i) => `${i ? 'L' : 'M'}${p.x(i).toFixed(1)},${p.y(v).toFixed(1)}`).join(' ') : '';
    });

    tracePrevision = computed(() => {
        const p = this.points();
        if (!p) return '';
        const depart = `M${p.x(p.debut).toFixed(1)},${p.y(p.hist[p.debut]).toFixed(1)}`;
        return depart + p.prev.map((v, i) => ` L${p.x(p.debut + 1 + i).toFixed(1)},${p.y(v).toFixed(1)}`).join('');
    });

    traceIntervalle = computed(() => {
        const p = this.points();
        if (!p) return '';
        const haut = p.haut.map((v, i) => `${i ? 'L' : 'M'}${p.x(p.debut + 1 + i).toFixed(1)},${p.y(v).toFixed(1)}`).join(' ');
        const bas = [...p.bas].reverse().map((v, i) => `L${p.x(p.debut + p.bas.length - i).toFixed(1)},${p.y(v).toFixed(1)}`).join(' ');
        return `${haut} ${bas} Z`;
    });

    xAujourdhui = computed(() => {
        const p = this.points();
        return p ? p.x(p.debut) : 0;
    });

    derniere = computed(() => this.prevision()?.previsions.at(-1) ?? null);
    variation = computed(() => {
        const p = this.prevision(), d = this.derniere();
        return p && d ? d.prix / p.dernier_cours - 1 : null;
    });

    ngOnInit(): void {
        this.service.getPrevisionPubliee().subscribe({ next: (p) => this.prevision.set(p), error: () => this.prevision.set(null) });
        this.service.getInfoClassification().subscribe({ next: (i) => this.info.set(i), error: () => this.info.set(null) });
    }

    nomModele(nom: string): string {
        const noms: Record<string, string> = {
            simple_cnn: 'CNN construit de zéro', mobilenet_v3_small: 'MobileNet-V3 Small', mobilenet_v3_large: 'MobileNet-V3 Large',
            shufflenet_v2: 'ShuffleNet-V2', regnet_y_400mf: 'RegNet-Y 400MF', efficientnet_b0: 'EfficientNet-B0',
            resnet18: 'ResNet-18', resnet50: 'ResNet-50', densenet121: 'DenseNet-121'
        };
        return noms[nom] ?? nom;
    }
}
