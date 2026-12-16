"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  Search,
  Plus,
  RefreshCw,
  Pencil,
  UserCheck,
  UserX,
  Users,
  X,
  Copy,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types et constantes                                                       */
/* -------------------------------------------------------------------------- */

type Role = "ADMIN" | "PROVISEUR" | "SURVEILLANT" | "PROFESSEUR";

type Utilisateur = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
  role: Role;
  actif: boolean;
  createdAt: string;
};

type FormulaireUtilisateur = {
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  role: Role;
};

const FORMULAIRE_VIDE: FormulaireUtilisateur = {
  nom: "",
  prenom: "",
  email: "",
  telephone: "",
  role: "PROFESSEUR",
};

const ROLES: { valeur: Role; label: string }[] = [
  { valeur: "ADMIN", label: "Administrateur" },
  { valeur: "PROVISEUR", label: "Proviseur" },
  { valeur: "SURVEILLANT", label: "Surveillant" },
  { valeur: "PROFESSEUR", label: "Professeur" },
];

function nomRole(role: Role) {
  return ROLES.find((item) => item.valeur === role)?.label ?? role;
}

function dateCourte(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fr-FR");
}

function initiales(prenom: string, nom: string) {
  return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau » : se remplit de jaune poussin au clic          */
/* -------------------------------------------------------------------------- */

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal" | "icone";
  delai?: number;
};

function BoutonEau({
  variante = "clair",
  delai = 0,
  className = "",
  children,
  onClick,
  ...reste
}: PropsBouton) {
  const [clics, setClics] = useState(0);

  const styles = {
    clair:
      "rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800",
    principal:
      "rounded-lg border border-gray-900 bg-white px-3 py-2 text-xs font-bold text-gray-900",
    icone:
      "rounded-lg border border-transparent bg-gray-100 p-2 text-gray-700",
  }[variante];

  return (
    <button
      type="button"
      {...reste}
      onClick={(evenement) => {
        setClics((n) => n + 1);

        if (!onClick) return;

        if (delai > 0) {
          setTimeout(() => onClick(evenement), delai);
        } else {
          onClick(evenement);
        }
      }}
      className={`btn-eau ${styles} ${className}`}
    >
      <span
        key={clics}
        aria-hidden
        className={`eau ${clics > 0 ? "eau-anime" : ""}`}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function UtilisateursPage() {
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [filtreRole, setFiltreRole] = useState("TOUS");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [utilisateurModifie, setUtilisateurModifie] =
    useState<Utilisateur | null>(null);

  const [formulaire, setFormulaire] =
    useState<FormulaireUtilisateur>(FORMULAIRE_VIDE);

  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [erreurFormulaire, setErreurFormulaire] = useState("");
  const [message, setMessage] = useState("");
  const [motDePasse, setMotDePasse] = useState("");

  const [confirmation, setConfirmation] = useState<Utilisateur | null>(null);
  const [changementStatut, setChangementStatut] = useState(false);
  const [copie, setCopie] = useState(false);

  const chargerUtilisateurs = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const reponse = await fetch("/api/admin/utilisateurs", {
        method: "GET",
        cache: "no-store",
      });

      const resultat = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          resultat.message || "Impossible de charger les utilisateurs."
        );
      }

      setUtilisateurs(resultat.utilisateurs ?? []);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerUtilisateurs();
  }, [chargerUtilisateurs]);

  /* Fermeture des fenêtres avec la touche Échap */
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      if (enregistrement || changementStatut) return;

      if (confirmation) {
        setConfirmation(null);
      } else if (modalOuvert) {
        setModalOuvert(false);
      } else if (motDePasse) {
        setMotDePasse("");
        setCopie(false);
      }
    }

    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [confirmation, modalOuvert, motDePasse, enregistrement, changementStatut]);

  const utilisateursFiltres = utilisateurs.filter((utilisateur) => {
    const texteRecherche =
      `${utilisateur.nom} ${utilisateur.prenom} ${utilisateur.email} ${
        utilisateur.telephone ?? ""
      }`.toLowerCase();

    const correspondRecherche = texteRecherche.includes(
      recherche.toLowerCase().trim()
    );

    const correspondRole =
      filtreRole === "TOUS" || utilisateur.role === filtreRole;

    const correspondStatut =
      filtreStatut === "TOUS" ||
      (filtreStatut === "ACTIF" && utilisateur.actif) ||
      (filtreStatut === "INACTIF" && !utilisateur.actif);

    return correspondRecherche && correspondRole && correspondStatut;
  });

  function ouvrirCreation() {
    setUtilisateurModifie(null);
    setFormulaire(FORMULAIRE_VIDE);
    setErreurFormulaire("");
    setMessage("");
    setMotDePasse("");
    setModalOuvert(true);
  }

  function ouvrirModification(utilisateur: Utilisateur) {
    setUtilisateurModifie(utilisateur);

    setFormulaire({
      nom: utilisateur.nom,
      prenom: utilisateur.prenom,
      email: utilisateur.email,
      telephone: utilisateur.telephone ?? "",
      role: utilisateur.role,
    });

    setErreurFormulaire("");
    setMessage("");
    setModalOuvert(true);
  }

  async function enregistrerUtilisateur(
    evenement: FormEvent<HTMLFormElement>
  ) {
    evenement.preventDefault();

    setEnregistrement(true);
    setErreurFormulaire("");
    setMessage("");

    try {
      const url = utilisateurModifie
        ? `/api/admin/utilisateurs/${encodeURIComponent(utilisateurModifie.id)}`
        : "/api/admin/utilisateurs";

      const reponse = await fetch(url, {
        method: utilisateurModifie ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: formulaire.nom.trim(),
          prenom: formulaire.prenom.trim(),
          email: formulaire.email.trim().toLowerCase(),
          telephone: formulaire.telephone.trim(),
          role: formulaire.role,
        }),
      });

      const resultat = await reponse.json();

      if (!reponse.ok) {
        throw new Error(resultat.message || "Enregistrement impossible.");
      }

      setModalOuvert(false);
      setMessage(resultat.message || "Enregistrement effectué.");
      setMotDePasse(resultat.motDePasseTemporaire || "");
      setCopie(false);

      await chargerUtilisateurs();
    } catch (e) {
      setErreurFormulaire(
        e instanceof Error ? e.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function changerStatut(utilisateur: Utilisateur) {
    const action = utilisateur.actif ? "desactiver" : "activer";

    setErreur("");
    setMessage("");
    setChangementStatut(true);

    try {
      const reponse = await fetch(
        `/api/admin/utilisateurs/${encodeURIComponent(utilisateur.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      const resultat = await reponse.json();

      if (!reponse.ok) {
        throw new Error(resultat.message || "Action impossible.");
      }

      setConfirmation(null);
      setMessage(resultat.message || "Statut mis à jour.");

      await chargerUtilisateurs();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Une erreur est survenue.");
      setConfirmation(null);
    } finally {
      setChangementStatut(false);
    }
  }

  async function copierMotDePasse() {
    if (!motDePasse) return;

    try {
      await navigator.clipboard.writeText(motDePasse);
      setCopie(true);
    } catch {
      setErreur(
        "La copie a échoué. Sélectionnez le mot de passe pour le copier."
      );
    }
  }

  const actifs = utilisateurs.filter((u) => u.actif).length;
  const inactifs = utilisateurs.length - actifs;
  const administrateurs = utilisateurs.filter((u) => u.role === "ADMIN").length;

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* ------------------------------ En-tête ------------------------------ */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Utilisateurs</h1>
            <p className="text-xs text-gray-700">
              Comptes des membres du personnel AFAKA.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <BoutonEau
              onClick={() => void chargerUtilisateurs()}
              disabled={chargement}
            >
              <RefreshCw size={15} className={chargement ? "animate-spin" : ""} />
              Actualiser
            </BoutonEau>

            <BoutonEau variante="principal" onClick={ouvrirCreation} delai={300}>
              <Plus size={15} />
              Nouvel utilisateur
            </BoutonEau>
          </div>
        </header>

        {/* ------------------------------ Chiffres ------------------------------ */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <CarteStat
            titre="Total"
            valeur={utilisateurs.length}
            variante="sombre"
          >
            <Users size={15} />
          </CarteStat>

          <CarteStat titre="Actifs" valeur={actifs} variante="jaune">
            <UserCheck size={15} />
          </CarteStat>

          <CarteStat titre="Inactifs" valeur={inactifs}>
            <UserX size={15} />
          </CarteStat>

          <CarteStat titre="Administrateurs" valeur={administrateurs}>
            <KeyRound size={15} />
          </CarteStat>
        </section>

        {/* ------------------------------ Messages ------------------------------ */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800"
          >
            <span className="flex items-start gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertTriangle size={14} />
              </span>
              {erreur}
            </span>

            <button
              type="button"
              onClick={() => setErreur("")}
              aria-label="Fermer le message"
              className="text-gray-400 transition-colors hover:text-gray-900"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {message && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={18} className="shrink-0" />
              {message}
            </span>

            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Fermer le message"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* ------------------------------- Tableau ------------------------------- */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="grid grid-cols-1 gap-2 border-b border-gray-100 p-3 md:grid-cols-3">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un utilisateur..."
                aria-label="Rechercher un utilisateur"
                className="champ w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm"
              />
            </div>

            <select
              value={filtreRole}
              onChange={(e) => setFiltreRole(e.target.value)}
              aria-label="Filtrer par rôle"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              <option value="TOUS">Tous les rôles</option>

              {ROLES.map((role) => (
                <option key={role.valeur} value={role.valeur}>
                  {role.label}
                </option>
              ))}
            </select>

            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              aria-label="Filtrer par statut"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="ACTIF">Actifs</option>
              <option value="INACTIF">Inactifs</option>
            </select>
          </div>

          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Utilisateur</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Rôle</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                  <th className="px-4 py-3 font-semibold">Création</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {chargement ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      Chargement des utilisateurs...
                    </td>
                  </tr>
                ) : utilisateursFiltres.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      Aucun utilisateur trouvé.
                    </td>
                  </tr>
                ) : (
                  utilisateursFiltres.map((utilisateur, index) => (
                    <tr
                      key={utilisateur.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-xs font-bold text-gray-900">
                            {initiales(utilisateur.prenom, utilisateur.nom)}
                          </span>

                          <div className="min-w-0">
                            <p className="truncate font-semibold text-gray-900">
                              {utilisateur.prenom} {utilisateur.nom}
                            </p>
                            <p className="truncate text-xs text-gray-500">
                              {utilisateur.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {utilisateur.telephone || "—"}
                      </td>

                      <td className="px-4 py-3">
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                          {nomRole(utilisateur.role)}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            utilisateur.actif
                              ? "bg-[#FFE55C] text-gray-900"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {utilisateur.actif ? "Actif" : "Inactif"}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {dateCourte(utilisateur.createdAt)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <BoutonEau
                            variante="icone"
                            title="Modifier"
                            aria-label={`Modifier ${utilisateur.prenom} ${utilisateur.nom}`}
                            onClick={() => ouvrirModification(utilisateur)}
                            delai={250}
                          >
                            <Pencil size={16} />
                          </BoutonEau>

                          <BoutonEau
                            variante="icone"
                            title={utilisateur.actif ? "Désactiver" : "Activer"}
                            aria-label={
                              utilisateur.actif
                                ? "Désactiver le compte"
                                : "Activer le compte"
                            }
                            onClick={() => setConfirmation(utilisateur)}
                            delai={250}
                          >
                            {utilisateur.actif ? (
                              <UserX size={17} />
                            ) : (
                              <UserCheck size={17} />
                            )}
                          </BoutonEau>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
            {utilisateursFiltres.length} utilisateur(s) affiché(s)
          </div>
        </section>
      </div>

      {/* ---------------------- Fenêtre ajout / modification ---------------------- */}
      {modalOuvert && (
        <div className="anim-fondu fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-900/40 p-3 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-formulaire"
            className="anim-pop my-auto w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="titre-formulaire"
                  className="text-lg font-bold text-gray-900"
                >
                  {utilisateurModifie
                    ? "Modifier l’utilisateur"
                    : "Nouvel utilisateur"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Renseignez les informations du compte.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOuvert(false)}
                aria-label="Fermer"
                className="p-1 text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={enregistrerUtilisateur} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Champ
                  label="Nom"
                  valeur={formulaire.nom}
                  changement={(nom) =>
                    setFormulaire((ancien) => ({ ...ancien, nom }))
                  }
                  requis
                />

                <Champ
                  label="Prénom"
                  valeur={formulaire.prenom}
                  changement={(prenom) =>
                    setFormulaire((ancien) => ({ ...ancien, prenom }))
                  }
                  requis
                />
              </div>

              <Champ
                label="Adresse e-mail"
                type="email"
                valeur={formulaire.email}
                changement={(email) =>
                  setFormulaire((ancien) => ({ ...ancien, email }))
                }
                requis
              />

              <Champ
                label="Téléphone"
                valeur={formulaire.telephone}
                changement={(telephone) =>
                  setFormulaire((ancien) => ({ ...ancien, telephone }))
                }
              />

              <div>
                <label
                  htmlFor="role-utilisateur"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Rôle
                </label>

                <select
                  id="role-utilisateur"
                  value={formulaire.role}
                  onChange={(e) =>
                    setFormulaire((ancien) => ({
                      ...ancien,
                      role: e.target.value as Role,
                    }))
                  }
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                >
                  {ROLES.map((role) => (
                    <option key={role.valeur} value={role.valeur}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              {!utilisateurModifie && (
                <p className="rounded-lg bg-[#FFF6BF] p-2.5 text-xs leading-4 text-gray-800">
                  Un mot de passe temporaire sera généré automatiquement.
                </p>
              )}

              {erreurFormulaire && (
                <p
                  role="alert"
                  className="anim-glisse rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-xs text-gray-800"
                >
                  {erreurFormulaire}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                {utilisateurModifie && utilisateurModifie.actif && (
                  <BoutonEau
                    onClick={() => {
                      setModalOuvert(false);
                      setConfirmation(utilisateurModifie);
                    }}
                    disabled={enregistrement}
                    delai={250}
                    className="mr-auto"
                  >
                    Désactiver
                  </BoutonEau>
                )}

                <BoutonEau
                  onClick={() => setModalOuvert(false)}
                  disabled={enregistrement}
                  delai={250}
                >
                  Annuler
                </BoutonEau>

                <BoutonEau
                  type="submit"
                  variante="principal"
                  disabled={enregistrement}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : utilisateurModifie
                      ? "Enregistrer"
                      : "Créer le compte"}
                </BoutonEau>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ------------------- Fenêtre activation / désactivation ------------------- */}
      {confirmation && (
        <div className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-confirmation"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                {confirmation.actif ? (
                  <UserX size={20} />
                ) : (
                  <UserCheck size={20} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  id="titre-confirmation"
                  className="text-base font-bold text-gray-900"
                >
                  {confirmation.actif
                    ? "Désactiver le compte ?"
                    : "Activer le compte ?"}
                </h2>

                <p className="mt-0.5 truncate text-xs text-gray-500">
                  {confirmation.prenom} {confirmation.nom}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmation(null)}
                disabled={changementStatut}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-5 text-gray-600">
              {confirmation.actif
                ? "Cet utilisateur ne pourra plus se connecter à son compte."
                : "Cet utilisateur pourra de nouveau se connecter à son compte."}
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <BoutonEau
                onClick={() => setConfirmation(null)}
                disabled={changementStatut}
                delai={250}
              >
                Annuler
              </BoutonEau>

              <BoutonEau
                variante="principal"
                onClick={() => void changerStatut(confirmation)}
                disabled={changementStatut}
              >
                {changementStatut
                  ? "Patientez..."
                  : confirmation.actif
                    ? "Désactiver"
                    : "Activer"}
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ----------------------- Fenêtre mot de passe ----------------------- */}
      {motDePasse && (
        <div className="anim-fondu fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-mot-de-passe"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-[#FFE55C] p-2.5 text-gray-900">
                <KeyRound size={20} />
              </div>

              <div>
                <h2 id="titre-mot-de-passe" className="text-base font-bold">
                  Compte créé
                </h2>

                <p className="text-xs text-gray-500">Mot de passe temporaire</p>
              </div>
            </div>

            <div className="break-all rounded-lg border border-dashed border-[#F2C800] bg-[#FFF6BF] p-3 font-mono text-sm text-gray-900">
              {motDePasse}
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Copiez ce mot de passe et transmettez-le à la personne concernée.
              Il ne sera plus affiché après la fermeture.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <BoutonEau
                onClick={() => {
                  setMotDePasse("");
                  setCopie(false);
                }}
                delai={250}
              >
                Fermer
              </BoutonEau>

              <BoutonEau
                variante="principal"
                onClick={() => void copierMotDePasse()}
              >
                <Copy size={14} />
                {copie ? "Copié" : "Copier"}
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ------------------------- Styles et animations ------------------------- */}
      <style jsx global>{`
        /* Bouton bouteille d'eau */
        .btn-eau {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          cursor: pointer;
          transition:
            transform 0.15s ease,
            box-shadow 0.2s ease,
            border-color 0.2s ease;
        }

        .btn-eau:hover:not(:disabled) {
          transform: translateY(-1px);
          border-color: #f2c800;
          box-shadow: 0 4px 10px rgba(31, 41, 55, 0.1);
        }

        .btn-eau:active:not(:disabled) {
          transform: translateY(0) scale(0.96);
        }

        .btn-eau:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .btn-eau:focus-visible {
          outline: 2px solid #1f2937;
          outline-offset: 2px;
        }

        .btn-eau .eau {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 100%;
          background: #ffe55c;
          transform: translateY(140%);
          pointer-events: none;
          z-index: 0;
        }

        .btn-eau .eau::before {
          content: "";
          position: absolute;
          left: 0;
          top: -9px;
          width: 200%;
          height: 10px;
          background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 10'%3E%3Cpath d='M0 5 Q10 0 20 5 T40 5 V10 H0 Z' fill='%23FFE55C'/%3E%3C/svg%3E")
            repeat-x;
          background-size: 40px 10px;
        }

        .btn-eau .eau-anime {
          animation: eau-monte 0.9s ease-in-out forwards;
        }

        .btn-eau .eau-anime::before {
          animation: vague 0.7s linear infinite;
        }

        @keyframes eau-monte {
          0% {
            transform: translateY(140%);
            opacity: 1;
          }
          55% {
            transform: translateY(0);
            opacity: 1;
          }
          75% {
            transform: translateY(0);
            opacity: 1;
          }
          100% {
            transform: translateY(0);
            opacity: 0;
          }
        }

        @keyframes vague {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-40px);
          }
        }

        /* Animations simples */
        .anim-apparition {
          animation: apparition 0.35s ease-out both;
        }

        .anim-glisse {
          animation: glisse 0.3s ease-out both;
        }

        .anim-fondu {
          animation: fondu 0.2s ease-out both;
        }

        .anim-pop {
          animation: pop 0.25s ease-out both;
        }

        .carte-anim {
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        }

        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
        }

        .champ {
          outline: none;
          transition:
            border-color 0.2s ease,
            box-shadow 0.2s ease;
        }

        .champ:focus {
          border-color: #1f2937;
          box-shadow: 0 0 0 3px #ffe55c;
        }

        @keyframes apparition {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes glisse {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes fondu {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes pop {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .anim-apparition,
          .anim-glisse,
          .anim-fondu,
          .anim-pop {
            animation: none;
          }

          .btn-eau,
          .carte-anim {
            transition: none;
          }

          .btn-eau .eau-anime {
            animation-duration: 0.01s;
          }

          .btn-eau .eau-anime::before {
            animation: none;
          }
        }

        /* Barre de défilement discrète */
        .scrollbar-hover {
          scrollbar-width: none;
        }

        .scrollbar-hover::-webkit-scrollbar {
          width: 0;
          height: 0;
        }

        .scrollbar-hover:hover {
          scrollbar-width: thin;
          scrollbar-color: #9ca3af transparent;
        }

        .scrollbar-hover:hover::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        .scrollbar-hover:hover::-webkit-scrollbar-track {
          background: transparent;
        }

        .scrollbar-hover:hover::-webkit-scrollbar-thumb {
          background: #9ca3af;
          border-radius: 9999px;
        }
      `}</style>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*  Petites cartes de statistiques                                            */
/* -------------------------------------------------------------------------- */

function CarteStat({
  titre,
  valeur,
  variante = "clair",
  children,
}: {
  titre: string;
  valeur: number;
  variante?: "clair" | "sombre" | "jaune";
  children: ReactNode;
}) {
  const styles = {
    clair: {
      carte: "border-gray-200 bg-white",
      texte: "text-gray-500",
      valeur: "text-gray-900",
      icone: "bg-gray-100 text-gray-800",
    },
    sombre: {
      carte: "border-gray-900 bg-gray-900",
      texte: "text-gray-400",
      valeur: "text-white",
      icone: "bg-[#FFE55C] text-gray-900",
    },
    jaune: {
      carte: "border-[#F2C800] bg-[#FFE55C]",
      texte: "text-gray-700",
      valeur: "text-gray-900",
      icone: "bg-white text-gray-900",
    },
  }[variante];

  return (
    <article
      className={`carte-anim anim-apparition flex items-center gap-3 rounded-xl border p-3 ${styles.carte}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}
      >
        {children}
      </span>

      <div className="min-w-0">
        <p className={`truncate text-xs font-medium ${styles.texte}`}>{titre}</p>
        <p className={`text-xl font-extrabold leading-6 ${styles.valeur}`}>
          {valeur}
        </p>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Champ de formulaire                                                       */
/* -------------------------------------------------------------------------- */

function Champ({
  label,
  valeur,
  changement,
  type = "text",
  requis = false,
}: {
  label: string;
  valeur: string;
  changement: (valeur: string) => void;
  type?: string;
  requis?: boolean;
}) {
  const id = `champ-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold text-gray-700"
      >
        {label}
      </label>

      <input
        id={id}
        type={type}
        value={valeur}
        onChange={(e) => changement(e.target.value)}
        required={requis}
        className="champ w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
      />
    </div>
  );
}