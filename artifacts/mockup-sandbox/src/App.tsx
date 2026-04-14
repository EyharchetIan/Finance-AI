import { TrendingUp, ShieldCheck, PiggyBank, Sparkles, Wallet } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";

import { modules as discoveredModules } from "./.generated/mockup-components";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";

type ModuleMap = Record<string, () => Promise<Record<string, unknown>>>;

function _resolveComponent(
  mod: Record<string, unknown>,
  name: string,
): ComponentType | undefined {
  const fns = Object.values(mod).filter(
    (v) => typeof v === "function",
  ) as ComponentType[];
  return (
    (mod.default as ComponentType) ||
    (mod.Preview as ComponentType) ||
    (mod[name] as ComponentType) ||
    fns[fns.length - 1]
  );
}

function PreviewRenderer({
  componentPath,
  modules,
}: {
  componentPath: string;
  modules: ModuleMap;
}) {
  const [Component, setComponent] = useState<ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setComponent(null);
    setError(null);

    async function loadComponent(): Promise<void> {
      const key = `./components/mockups/${componentPath}.tsx`;
      const loader = modules[key];
      if (!loader) {
        setError(`No component found at ${componentPath}.tsx`);
        return;
      }

      try {
        const mod = await loader();
        if (cancelled) {
          return;
        }
        const name = componentPath.split("/").pop()!;
        const comp = _resolveComponent(mod, name);
        if (!comp) {
          setError(
            `No exported React component found in ${componentPath}.tsx\n\nMake sure the file has at least one exported function component.`,
          );
          return;
        }
        setComponent(() => comp);
      } catch (e) {
        if (cancelled) {
          return;
        }

        const message = e instanceof Error ? e.message : String(e);
        setError(`Failed to load preview.\n${message}`);
      }
    }

    void loadComponent();

    return () => {
      cancelled = true;
    };
  }, [componentPath, modules]);

  if (error) {
    return (
      <pre style={{ color: "red", padding: "2rem", fontFamily: "system-ui" }}>
        {error}
      </pre>
    );
  }

  if (!Component) return null;

  return <Component />;
}

function getBasePath(): string {
  return import.meta.env.BASE_URL.replace(/\/$/, "");
}

function getPreviewPath(): string | null {
  const basePath = getBasePath();
  const { pathname } = window.location;
  const local =
    basePath && pathname.startsWith(basePath)
      ? pathname.slice(basePath.length) || "/"
      : pathname;
  const match = local.match(/^\/preview\/(.+)$/);
  return match ? match[1] : null;
}

function FinanceLandingPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Badge className="mb-5 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/20">
          SmartMoney · Finanzas con IA
        </Badge>

        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
              Tu dinero, tu estrategia, tu asistente financiero inteligente.
            </h1>
            <p className="mt-4 max-w-2xl text-slate-300">
              Controla gastos, crea metas de ahorro, analiza compras y recibe
              recomendaciones personalizadas con IA en una sola plataforma.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="bg-emerald-500 text-slate-950 hover:bg-emerald-400">
                Empezar gratis
              </Button>
              <Button variant="outline" className="border-slate-600 text-slate-200">
                Ver demostración
              </Button>
            </div>
          </div>

          <Card className="border-slate-700 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-emerald-300">
                <Sparkles className="h-5 w-5" />
                Panel de salud financiera
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-slate-200">
              <div className="rounded-md bg-slate-800 p-3">
                Saldo mensual: <span className="font-semibold">$4,850</span>
              </div>
              <div className="rounded-md bg-slate-800 p-3">
                Ahorro automático: <span className="font-semibold">$620</span>
              </div>
              <div className="rounded-md bg-slate-800 p-3">
                Score financiero: <span className="font-semibold text-emerald-300">87/100</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-16 md:grid-cols-3">
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-emerald-300" />
              Gestión de gastos
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-300">
            Registra ingresos y egresos por categoría para visualizar en qué se
            va tu dinero cada mes.
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <PiggyBank className="h-5 w-5 text-emerald-300" />
              Metas de ahorro
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-300">
            Define objetivos con progreso visual, alertas inteligentes y planes
            de aportación sugeridos por IA.
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5 text-emerald-300" />
              Simulador “¿Qué pasaría si?”
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-300">
            Prueba escenarios antes de comprar, invertir o suscribirte para
            tomar mejores decisiones.
          </CardContent>
        </Card>
      </section>

      <section className="border-t border-slate-800 bg-slate-900/40 py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 md:flex-row md:items-center">
          <p className="max-w-2xl text-slate-300">
            Seguridad bancaria, recomendaciones personalizadas y una experiencia
            financiera moderna diseñada para crecer contigo.
          </p>
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
            Cifrado y privacidad de extremo a extremo.
          </div>
        </div>
      </section>
    </main>
  );
}

function App() {
  const previewPath = getPreviewPath();

  if (previewPath) {
    return (
      <PreviewRenderer
        componentPath={previewPath}
        modules={discoveredModules}
      />
    );
  }

  return <FinanceLandingPage />;
}

export default App;
