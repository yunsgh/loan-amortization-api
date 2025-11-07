// api/amortization.js

// Fonction pour arrondir les valeurs monétaires à deux décimales
const round = (num) => Math.round(num * 100) / 100;

module.exports = (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*'); 

    // Récupération et validation des paramètres
    const { principal, rate, term_years } = req.query;

    const P = parseFloat(principal); // Montant Principal
    const R_annual = parseFloat(rate); // Taux Annuel (%)
    const Y = parseInt(term_years); // Durée en Années

    if (isNaN(P) || isNaN(R_annual) || isNaN(Y) || P <= 0 || Y <= 0 || R_annual < 0) {
        return res.status(400).json({
            success: false,
            error: "Veuillez fournir un 'principal' (>0), un 'rate' (>0), et un 'term_years' (>0) valides."
        });
    }

    // Conversion des variables pour la formule :
    const R_monthly = (R_annual / 100) / 12; // Taux mensuel (i)
    const N = Y * 12; // Nombre total de paiements (n)
    
    //---------------------------------------------------------
    // 1. Calcul du Paiement Mensuel (M) - Formule M = P [i(1+i)^n / ((1+i)^n - 1)]
    //---------------------------------------------------------
    
    // Si le taux est 0 (prêt sans intérêt)
    if (R_monthly === 0) {
        const monthlyPayment = round(P / N);
        
        return res.status(200).json({
            success: true,
            monthly_payment: monthlyPayment,
            total_interest_paid: 0,
            total_cost: P,
            amortization_schedule: [], // L'amortissement sans intérêt est trivial
            warning: "Prêt sans intérêt (taux 0%). Le tableau d'amortissement n'est pas détaillé."
        });
    }

    const numerator = R_monthly * Math.pow((1 + R_monthly), N);
    const denominator = Math.pow((1 + R_monthly), N) - 1;
    const monthlyPayment = round(P * (numerator / denominator));

    //---------------------------------------------------------
    // 2. Calcul du Tableau d'Amortissement (Itération)
    //---------------------------------------------------------
    
    let remainingBalance = P;
    let totalInterestPaid = 0;
    const schedule = [];

    for (let month = 1; month <= N; month++) {
        
        const startingBalance = remainingBalance;
        
        // Calcul des intérêts payés ce mois-ci
        let interestPaid = round(startingBalance * R_monthly);
        
        // Calcul du capital remboursé
        let principalPaid = round(monthlyPayment - interestPaid);
        
        // Correction pour le dernier paiement (afin que le solde tombe à zéro exactement)
        if (month === N) {
            principalPaid = round(startingBalance); // Le capital remboursé est le solde restant
            // Le dernier paiement est ajusté pour couvrir le capital restant + l'intérêt
            interestPaid = round(startingBalance * R_monthly); 
            // C'est le paiement exact pour le dernier mois.
            const finalPayment = round(startingBalance + interestPaid); 
            principalPaid = round(finalPayment - interestPaid);
            
            // On s'assure que le dernier paiement ne soit pas négatif
            if (principalPaid < 0) principalPaid = 0;

            remainingBalance = 0;

        } else {
            remainingBalance = round(startingBalance - principalPaid);
        }

        // Mise à jour des totaux
        totalInterestPaid = round(totalInterestPaid + interestPaid);

        // Ajout à l'échéancier
        schedule.push({
            month: month,
            starting_balance: startingBalance,
            payment: (month === N) ? round(principalPaid + interestPaid) : monthlyPayment,
            interest_paid: interestPaid,
            principal_paid: principalPaid,
            ending_balance: remainingBalance,
        });
    }
    
    //---------------------------------------------------------
    // 3. Réponse Finale
    //---------------------------------------------------------

    const totalCost = round(P + totalInterestPaid);
    
    res.status(200).json({
        success: true,
        summary: {
            principal_amount: P,
            annual_rate: R_annual,
            term_years: Y,
            total_payments: N,
            monthly_payment: monthlyPayment,
            total_interest_paid: totalInterestPaid,
            total_cost: totalCost,
        },
        amortization_schedule: schedule,
    });
};
