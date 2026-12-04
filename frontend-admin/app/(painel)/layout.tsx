import { AdminShell } from "@/components/AdminShell";

// Todas as telas do painel (/ e /admin/*) passam por aqui:
// exige login de ADMIN e desenha o menu lateral + barra do topo.
export default function PainelLayout({ children }: LayoutProps<"/">) {
  return <AdminShell>{children}</AdminShell>;
}
