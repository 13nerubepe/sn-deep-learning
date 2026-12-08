import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppConstantRoute } from '@/app/constants';
import { LoupeGradcamComponent } from './loupe-gradcam';

// Page d'accueil : un titre, une image et deux boutons vers l'explication des deux notebooks
@Component({
    selector: 'app-a-propos',
    standalone: true,
    imports: [RouterLink, LoupeGradcamComponent],
    templateUrl: './a-propos.html',
    styleUrl: './a-propos.scss'
})
export class AProposComponent {
    readonly routes = AppConstantRoute;
}
