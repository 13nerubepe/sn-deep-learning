import { Component, computed, inject } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LayoutService } from '@/app/pages/service/service/layout.service';
import { Menu } from 'primeng/menu';
import { AuthService } from '@/app/pages/service/service/auth.service';
import { AppConstantRoute } from '@/app/constants';

// Barre du haut, comme sur un site : logo, navigation, mode sombre et compte.
// Sur mobile, le bouton « menu » ouvre le menu latéral.
@Component({
    selector: 'app-topbar',
    standalone: true,
    imports: [RouterModule, CommonModule, Menu],
    template: ` <header class="layout-topbar dp-barre">
        <div class="dp-barre-interieur">
            <button type="button" class="layout-menu-button layout-topbar-action dp-burger" aria-label="Ouvrir le menu" (click)="layoutService.onMenuToggle()">
                <i class="pi pi-bars"></i>
            </button>

            <a class="layout-topbar-logo dp-logo" routerLink="/" aria-label="DermaPharm AI, accueil">
                <svg viewBox="0 0 54 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <defs>
                        <linearGradient id="dp-orange" x1="4" y1="2" x2="50" y2="38" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stop-color="#FFB52E" />
                            <stop offset="50%" stop-color="#FF7900" />
                            <stop offset="100%" stop-color="#E94B00" />
                        </linearGradient>
                    </defs>
                    <path d="M18 2C18 2 5 16.5 5 25A13 13 0 0 0 31 25C31 16.5 18 2 18 2Z" fill="url(#dp-orange)" />
                    <path d="M15.5 17.5H20.5V22.5H25.5V27.5H20.5V32.5H15.5V27.5H10.5V22.5H15.5Z" fill="#ffffff" />
                    <path d="M31 33L38 25L44 28L50 13" stroke="url(#dp-orange)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                    <circle cx="38" cy="25" r="2.6" fill="#FF9A00" />
                    <circle cx="44" cy="28" r="2.6" fill="#FF9A00" />
                    <circle cx="50" cy="13" r="3.2" fill="#E94B00" />
                </svg>
                <span>DermaPharm <span class="text-primary">AI</span></span>
            </a>

            <nav class="dp-nav" aria-label="Navigation principale">
                @for (lien of liens; track lien.route) {
                    <a [routerLink]="lien.route" routerLinkActive="dp-actif" [routerLinkActiveOptions]="{ exact: lien.exact }">{{ lien.libelle }}</a>
                }
            </nav>

            <div class="dp-actions">
                <button type="button" class="layout-topbar-action" [attr.aria-label]="layoutService.isDarkTheme() ? 'Passer en mode clair' : 'Passer en mode sombre'" (click)="toggleDarkMode()">
                    <i [ngClass]="{ pi: true, 'pi-moon': layoutService.isDarkTheme(), 'pi-sun': !layoutService.isDarkTheme() }"></i>
                </button>
                <a class="dp-essai" [routerLink]="['/', routes.Classification_PATH, 'prediction']">
                    <i class="pi pi-camera"></i><span>Tester une photo</span>
                </a>
                <button type="button" class="dp-compte" aria-haspopup="true" [attr.aria-label]="'Compte de ' + displayName()" (click)="userMenu.toggle($event)">
                    <span class="dp-avatar">{{ initials() }}</span>
                </button>
                <p-menu #userMenu [model]="userItems" [popup]="true" appendTo="body" />
            </div>
        </div>
    </header>`
})
export class AppTopbar {
    private router = inject(Router);
    private readonly authService = inject(AuthService);
    readonly routes = AppConstantRoute;
    layoutService = inject(LayoutService);

    // Liens de la navigation principale
    readonly liens = [
        { libelle: 'Accueil', route: '/' + AppConstantRoute.APropos_PATH, exact: true },
        { libelle: 'Maladies de peau', route: '/' + AppConstantRoute.Classification_PATH, exact: false },
        { libelle: 'Prévision Merck', route: '/' + AppConstantRoute.Prevision_PATH, exact: false },
        { libelle: 'Méthode', route: '/' + AppConstantRoute.Notebook_PATH, exact: false }
    ];

    displayName = computed(() => {
        const user = this.authService.user();
        const nomComplet = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim();
        return nomComplet || user?.email?.split('@')[0] || 'Utilisateur';
    });
    initials = computed(() =>
        this.displayName()
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((partie) => partie[0].toUpperCase())
            .join('')
    );

    userItems: MenuItem[] = [
        { label: 'Mon profil', icon: 'pi pi-user', command: () => this.router.navigate(['/profil']) },
        { separator: true },
        { label: 'Se déconnecter', icon: 'pi pi-sign-out', styleClass: 'text-red-500', command: () => this.authService.logout() }
    ];

    toggleDarkMode() {
        this.layoutService.layoutConfig.update((state) => ({ ...state, darkTheme: !state.darkTheme }));
    }
}
