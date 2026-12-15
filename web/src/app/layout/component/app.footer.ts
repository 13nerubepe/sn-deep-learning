import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppConstantRoute } from '@/app/constants';

// Pied de page du site : la marque, les modules, les notebooks et l'avertissement médical / financier
@Component({
    standalone: true,
    selector: 'app-footer',
    imports: [RouterLink],
    template: `<footer class="layout-footer dp-pied">
        <div class="dp-pied-grille">
            <div class="dp-pied-marque">
                <span class="dp-pied-logo">DermaPharm <span class="text-primary">AI</span></span>
                <p>Deux modèles de deep learning au service de la dermatologie et de la pharma : un CNN qui reconnaît des maladies de peau, un modèle de série temporelle qui prévoit le cours de Merck.</p>
            </div>
            <nav aria-label="Modules">
                <span class="dp-pied-titre">Modules</span>
                <a [routerLink]="['/', routes.Classification_PATH, 'prediction']">Tester une photo</a>
                <a [routerLink]="['/', routes.Classification_PATH, 'performance']">Performance du CNN</a>
                <a [routerLink]="['/', routes.Prevision_PATH, 'prevision']">Prévision Merck</a>
                <a [routerLink]="['/', routes.Prevision_PATH, 'fiabilite']">Fiabilité (backtest)</a>
            </nav>
            <nav aria-label="Méthode">
                <span class="dp-pied-titre">Méthode</span>
                <a [routerLink]="['/', routes.Notebook_PATH, 1]">Notebook 1 · CNN</a>
                <a [routerLink]="['/', routes.Notebook_PATH, 2]">Notebook 2 · NeuralProphet</a>
            </nav>
        </div>
        <div class="dp-pied-bas pb-14">
            <span>© {{ annee }} DermaPharm AI</span>
            <span>Ne remplace ni un avis médical, ni un conseil en investissement.</span>
        </div>
    </footer>
    <!-- Signature en bas à droite de toutes les pages -->
    <span class="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-surface-900 px-4 py-2 text-sm font-semibold text-white shadow-lg dark:bg-surface-0 dark:text-surface-900">
        <i class="pi pi-sparkles text-xs" aria-hidden="true"></i> Powered by Neru
    </span>`
})
export class AppFooter {
    readonly annee = new Date().getFullYear();
    readonly routes = AppConstantRoute;
}
