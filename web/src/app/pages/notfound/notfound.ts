import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AppFloatingConfigurator } from '../../layout/component/app.floatingconfigurator';
import { AppConstantRoute } from '@/app/constants';

// Page affichée quand l'adresse demandée n'existe pas : on propose les vraies pages du projet.
@Component({
    selector: 'app-notfound',
    standalone: true,
    imports: [RouterModule, AppFloatingConfigurator, ButtonModule],
    template: `<app-floating-configurator />
        <main class="flex min-h-screen items-center justify-center bg-surface-50 px-4 py-12 dark:bg-surface-950">
            <div class="w-full max-w-lg rounded-3xl border border-surface-200 bg-surface-0 p-8 shadow-sm dark:border-surface-700 dark:bg-surface-900 sm:p-10">
                <a routerLink="/" class="mb-8 flex items-center gap-2 text-lg font-semibold">
                    <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-contrast"><i class="pi pi-heart-fill text-sm"></i></span>
                    DermaPharm <span class="text-primary">AI</span>
                </a>
                <span class="text-sm font-semibold text-primary">Erreur 404</span>
                <h1 class="!mb-2 !mt-1 text-3xl font-semibold">Cette page n'existe pas</h1>
                <p class="!mb-8 text-muted-color">L'adresse a peut-être été mal saisie, ou la page a été déplacée. Voici les pages du projet :</p>

                <nav class="flex flex-col divide-y divide-surface-200 dark:divide-surface-700">
                    @for (lien of liens; track lien.route) {
                        <a [routerLink]="lien.route" class="group flex items-center gap-4 py-4">
                            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><i [class]="lien.icone"></i></span>
                            <span class="flex flex-1 flex-col">
                                <span class="font-medium group-hover:text-primary">{{ lien.titre }}</span>
                                <span class="text-sm text-muted-color">{{ lien.texte }}</span>
                            </span>
                            <i class="pi pi-arrow-right text-muted-color transition group-hover:translate-x-1 group-hover:text-primary"></i>
                        </a>
                    }
                </nav>

                <p-button label="Retour à l'accueil" icon="pi pi-home" routerLink="/" styleClass="mt-8 w-full" />
            </div>
        </main>`
})
export class Notfound {
    readonly liens = [
        { route: '/' + AppConstantRoute.Classification_PATH, icone: 'pi pi-image', titre: 'Classification de maladies de peau', texte: 'Notebook 1 : tester le CNN sur une photo' },
        { route: '/' + AppConstantRoute.Prevision_PATH, icone: 'pi pi-chart-line', titre: 'Prévision du cours de Merck', texte: 'Notebook 2 : les 20 prochaines séances' },
        { route: '/' + AppConstantRoute.Notebook_PATH + '/1', icone: 'pi pi-book', titre: 'Les étapes des notebooks', texte: 'Ce que fait chaque notebook, pas à pas' }
    ];
}
