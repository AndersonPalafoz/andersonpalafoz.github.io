import { LearningImage } from "@/components/learning-image";
import {
  LEARNING_IMAGE_PILOT_SURFACES,
  pilotImagesBySurface,
} from "@/lib/learning-image-pilot";

/**
 * Seção do piloto de imagens úteis para iniciantes.
 * `surfaces` escolhe o recorte da página: TH + Sobrevivência em /materiais,
 * sessão A1 em /objetivos/comecar-do-zero.
 */
export function LearningImagePilot({ surfaces }: { surfaces: string[] }) {
  const groups = LEARNING_IMAGE_PILOT_SURFACES.filter((surface) =>
    surfaces.includes(surface.id),
  );
  if (groups.length === 0) return null;

  return (
    <section
      className="border-t border-border px-4 py-16 md:px-8 lg:px-16"
      aria-labelledby="imagens-uteis-title"
    >
      <div className="mx-auto w-full max-w-7xl">
        <span className="section-kicker">Imagens que ensinam</span>
        <h2
          id="imagens-uteis-title"
          className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl"
        >
          Olhe, decida e fale em inglês
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
          Para quem está começando, imagem boa não é enfeite: ela mostra a
          situação, o horário, o preço ou a posição da língua — e você
          responde olhando para ela. Toque em Ampliar para ver maior.
        </p>

        {groups.map((group) => (
          <div key={group.id} className="mt-12">
            <h3 className="text-2xl font-black text-foreground">{group.title}</h3>
            <p className="mt-2 max-w-3xl text-base leading-7 text-muted-foreground">
              {group.intro}
            </p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {pilotImagesBySurface(group.id).map((image) => (
                <LearningImage key={image.id} image={image} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
