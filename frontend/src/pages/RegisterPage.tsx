import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Veuillez saisir votre nom.');
      return;
    }
    if (!email.includes('@')) {
      setError('Veuillez saisir une adresse email valide.');
      return;
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name.trim(), email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'inscription.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 zellige-bg">
      <div className="glass-card w-full max-w-[400px] p-7 rounded-t-[120px] rounded-b-2xl border border-white/80 shadow-xl">
        <div className="text-center mb-5 pt-2">
          <div className="font-serif tracking-[0.16em] text-[18px] font-bold text-[#6E0F2E]">
            DARIJA NEXUS
          </div>
          <h1 className="font-serif text-[26px] font-bold text-[#201C38] mt-1">
            Créer un compte
          </h1>
          <p className="text-[12px] text-[#201C38]/70 mt-1">
            Rejoignez Darija Nexus en quelques secondes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {error && (
            <div className="bg-[#6E0F2E]/10 border border-[#6E0F2E]/30 text-[#6E0F2E] text-[12px] px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-[#201C38] mb-1">
              Nom
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Israaa"
              className="w-full bg-white/75 border border-[#201C38]/15 rounded-lg px-3 py-2 text-[13px] text-[#201C38] focus:outline-none focus:border-[#6E0F2E]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#201C38] mb-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
              className="w-full bg-white/75 border border-[#201C38]/15 rounded-lg px-3 py-2 text-[13px] text-[#201C38] focus:outline-none focus:border-[#6E0F2E]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#201C38] mb-1">
              Mot de passe
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 caractères"
              className="w-full bg-white/75 border border-[#201C38]/15 rounded-lg px-3 py-2 text-[13px] text-[#201C38] focus:outline-none focus:border-[#6E0F2E]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#6E0F2E] hover:bg-[#560A26] disabled:opacity-60 text-white text-[13px] font-medium py-2.5 rounded-[9px] flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{submitting ? 'Création...' : "S'inscrire"}</span>
          </button>
        </form>

        <p className="text-center text-[12px] text-[#201C38]/75 mt-4">
          Déjà un compte ?{' '}
          <Link to="/login" className="text-[#6E0F2E] font-semibold hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
};
