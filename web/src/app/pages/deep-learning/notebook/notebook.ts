import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import { AppConstantRoute } from '@/app/constants';
import { DeepLearningService } from '@/app/pages/service/service/deep-learning-service';

interface Fait { titre: string; valeur: string; }
interface Etape { titre: string; texte: string; }
interface ContenuNotebook {
    numero: 1 | 2;
    couleur: 'peau' | 'bourse';
    icone: string;
    titre: string;
    resume: string;
    faits: Fait[];
    etapes: Etape[];
    retenir: string[];
    module: { libelle: string; route: string };
}

// Explication d'un notebook : le même composant sert pour le notebook 1 et le notebook 2
@Component({
    selector: 'app-notebook',
    standalone: true,
    imports: [RouterLink],
    templateUrl: './notebook.html',
    styleUrl: './notebook.scss'
})
export class NotebookComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private service = inject(DeepLearningService);
    readonly routes = AppConstantRoute;

    private numero = toSignal(this.route.paramMap.pipe(map((p) => (p.get('numero') === '2' ? 2 : 1))), { initialValue: 1 });
    private modeleRetenu = signal<string | null>(null);

    readonly contenu = computed<ContenuNotebook>(() => (this.numero() === 2 ? this.notebook2() : this.notebook1()));
    readonly autre = computed(() => (this.numero() === 2 ? 1 : 2));

    ngOnInit(): void {
        this.service.getInfoClassification().subscribe({
            next: (info) => this.modeleRetenu.set(this.nomModele(info.architecture)),
            error: () => this.modeleRetenu.set(null)
        });
    }

    private notebook1(): ContenuNotebook {
        return {
            numero: 1,
            couleur: 'peau',
            icone: 'pi pi-image',
            titre: 'Reconnaître une maladie de peau sur une photo',
            resume: "Un réseau de neurones convolutif (CNN) apprend à reconnaître 3 maladies de peau. Neuf CNN sont comparés, puis la meilleure configuration est choisie avec une règle inspirée du challenge ISIC, vérifiée en validation croisée et branchée dans l'application.",
            faits: [
                { titre: 'Données', valeur: '20 Skin Diseases Dataset (Kaggle) : Tinea, Vascular Tumors et Warts (380 photos d’entraînement, 67 de validation, 128 de test)' },
                { titre: 'Modèle', valeur: this.modeleRetenu() ? `${this.modeleRetenu()}, choisi parmi 9 CNN` : '9 CNN comparés, dont 8 pré-entraînés sur ImageNet' },
                { titre: 'Règle de choix', valeur: 'Moins de malades ratés (accuracy équilibrée, ISIC), puis moins de fausses alertes (précision macro), puis AUC' }
            ],
            etapes: [
                { titre: 'Explorer les images', texte: 'Structure des dossiers, formats, tailles, couleurs et luminosité de chaque maladie, recherche des images illisibles.' },
                { titre: 'Nettoyer', texte: 'Doublons retirés grâce à une empreinte MD5, y compris les photos du train déjà présentes dans le test (fuite de données).' },
                { titre: 'Découper, puis décider', texte: 'Découpage stratifié train / validation / test. Urticaria et Vasculitis sont exclues : trop peu d’images pour les apprendre ET les noter (règle : 10 images au total, 5 dans le test).' },
                { titre: 'Préparer les images', texte: '224 × 224 pixels, normalisation ImageNet ; augmentation (recadrage, miroirs, rotation, lumière) sur le train seulement, sans toucher à la teinte, qui est un signe médical.' },
                { titre: 'Gérer le déséquilibre', texte: '7 méthodes comparées à l’absence de correction : suréchantillonnage, sous-échantillonnage, augmentation ciblée, poids de classes, class-balanced loss, focal loss, logit adjustment.' },
                { titre: "Montrer qu'un CNN de zéro ne suffit pas", texte: 'Avec 380 photos, le CNN construit de zéro reste en sous-apprentissage : on passe au transfer learning.' },
                { titre: 'Transfer learning en deux temps', texte: "Temps 1 : seule la nouvelle tête apprend (AdamW, taux 0,001). Temps 2 : fine-tuning de tout le réseau, plus doucement (taux 0,0001), avec early stopping." },
                { titre: 'Comparer un facteur à la fois', texte: 'Phase 1 : les 9 architectures. Phase 2 : le déséquilibre. Phase 3 : taux d’apprentissage et augmentation. Phase 4 : la stratégie de fine-tuning. Phase 5 : validation croisée à 5 plis des 2 meilleures.' },
                { titre: 'Entraîner et contrôler le modèle final', texte: 'Un entraînement plus long, puis diagnostic du sur-apprentissage, 3 remèdes comparés, et vérification de l’équilibre entre maladies.' },
                { titre: 'Évaluer sur le test, une seule fois', texte: 'Intervalles de confiance, matrice de confusion, rappel et précision de chaque maladie, courbes ROC, rappel top-2 et seuil « à vérifier par un médecin ».' },
                { titre: 'Expliquer et exporter', texte: "Grad-CAM montre où le réseau regarde. Le modèle est exporté pour l'application, puis rechargé pour vérifier qu'il donne les mêmes probabilités." }
            ],
            retenir: [
                'Seules 3 maladies sur 5 sont gardées : Urticaria et Vasculitis ont trop peu de photos pour être notées de façon fiable.',
                'Sur CPU, la validation croisée n’a été faite que pour les 2 meilleures configurations.',
                'Le modèle aide à orienter, il ne remplace pas un diagnostic médical : sous le seuil de confiance, l’image est à faire vérifier.'
            ],
            module: { libelle: 'Tester le modèle sur une photo', route: AppConstantRoute.Classification_PATH }
        };
    }

    private notebook2(): ContenuNotebook {
        return {
            numero: 2,
            couleur: 'bourse',
            icone: 'pi pi-chart-line',
            titre: 'Prévoir le cours de Merck sur 20 jours',
            resume: "Un modèle de série temporelle, NeuralProphet, apprend l'évolution du prix de l'action Merck (MRK) et prévoit les 20 prochains jours de bourse.",
            faits: [
                { titre: 'Données', valeur: 'Cours de clôture de Merck (MRK) depuis 2015, Yahoo Finance' },
                { titre: 'Modèle', valeur: 'NeuralProphet : 60 jours observés en entrée, 20 jours ouvrés prévus' },
                { titre: 'Contrôle', valeur: 'Backtest sur les 20 derniers jours connus : MAE, RMSE, MAPE' }
            ],
            etapes: [
                { titre: 'Récupérer les cours', texte: 'Les prix de clôture quotidiens de Merck sont téléchargés depuis Yahoo Finance avec yfinance.' },
                { titre: 'Préparer la série', texte: 'Une ligne par jour de bourse, avec la date et le prix, au format attendu par NeuralProphet.' },
                { titre: 'Construire le modèle', texte: 'Un réseau autorégressif regarde les 60 derniers jours pour prévoir les 20 suivants, en tenant compte de la saisonnalité annuelle.' },
                { titre: 'Contrôler la fiabilité', texte: "On cache les 20 derniers jours connus, on les prévoit, puis on mesure l'erreur et on la compare à une prévision naïve (le dernier prix répété)." },
                { titre: 'Prévoir les 20 prochains jours', texte: "Le modèle est réentraîné sur toutes les données et sa prévision est affichée dans l'application." }
            ],
            retenir: [
                'La bourse réagit à des événements que le modèle ne voit pas (annonces, résultats, actualité).',
                'Une prévision qui ne fait pas mieux que la référence naïve doit être lue avec prudence.',
                'Ce n’est pas un conseil financier.'
            ],
            module: { libelle: 'Voir la prévision', route: AppConstantRoute.Prevision_PATH }
        };
    }

    private nomModele(nom: string): string {
        const noms: Record<string, string> = {
            simple_cnn: 'CNN fait maison', mobilenet_v3_small: 'MobileNet-V3 Small', mobilenet_v3_large: 'MobileNet-V3 Large',
            shufflenet_v2: 'ShuffleNet-V2', regnet_y_400mf: 'RegNet-Y 400MF', efficientnet_b0: 'EfficientNet-B0',
            resnet18: 'ResNet-18', resnet50: 'ResNet-50', densenet121: 'DenseNet-121'
        };
        return noms[nom] ?? nom;
    }
}
