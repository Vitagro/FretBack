package com.fretback.app;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Rend explicite le mode edge-to-edge (deja impose par l'OS a partir
        // d'Android 15 / targetSdk eleve, mais le laisser implicite provoque un
        // calcul incoherent de env(safe-area-inset-bottom) en CSS selon les
        // constructeurs (Samsung One UI notamment) — la barre de navigation
        // systeme peut alors recouvrir le bas de la page. Applique des le
        // depart plutot que decouvert/corrige apres coup (cf. FreshLink-Mobile).
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        super.onCreate(savedInstanceState);
    }
}
