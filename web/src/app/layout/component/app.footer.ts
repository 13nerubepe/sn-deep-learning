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
        <div class="dp-pied-bas">
            <span>© {{ annee }} DermaPharm AI · Projet de Deep Learning, M2 Data Science</span>
            <span>Outil pédagogique : ni diagnostic médical, ni conseil en investissement.</span>
        </div>
    </footer>`
})
export class AppFooter {
    readonly annee = new Date().getFullYear();
    readonly routes = AppConstantRoute;
}
