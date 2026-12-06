import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

export function useApi(caminho) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!caminho) return;

    let ativo = true;

    async function carregar() {
      setCarregando(true);
      setErro('');

      try {
        const resposta = await api(caminho);
        if (ativo) setDados(resposta);
      } catch (erro) {
        if (ativo) setErro(erro.message);
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();

    return () => {
      ativo = false;
    };
  }, [caminho, versao]);

  const recarregar = useCallback(() => setVersao((valor) => valor + 1), []);

  return { dados, carregando, erro, recarregar };
}