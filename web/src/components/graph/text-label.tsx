"use client";

import { useEffect, useMemo, useState } from "react";
import { ThreeEvent, useThree } from "@react-three/fiber";
import { CanvasTexture, PerspectiveCamera, SRGBColorSpace } from "three";

import type { Position } from "@/components/graph/layout";

const RESOLUTION = 3;

type TextLabelProps = {
  text: string;
  position: Position;
  color: string;
  borderColor: string;
  backgroundColor: string;
  fontSize: number;
  order: number;
  /** Desplazamiento hacia arriba, en alturas de etiqueta. */
  lift?: number;
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
};

/** Dibuja el texto en un canvas que se usa como textura. */
function drawLabel(
  { text, color, borderColor, backgroundColor, fontSize }: TextLabelProps,
  fontFamily: string,
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  const font = `600 ${fontSize}px ${fontFamily}`;
  context.font = font;
  const height = Math.ceil(fontSize * 1.7);
  const width = Math.max(
    Math.ceil(context.measureText(text).width + fontSize),
    height,
  );
  canvas.width = width * RESOLUTION;
  canvas.height = height * RESOLUTION;
  context.scale(RESOLUTION, RESOLUTION);
  context.beginPath();
  context.roundRect(0.75, 0.75, width - 1.5, height - 1.5, 5);
  context.fillStyle = backgroundColor;
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = borderColor;
  context.stroke();
  context.font = font;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, width / 2, height / 2 + 0.5);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, width, height };
}

/** Etiqueta que siempre mira a la cámara y conserva su tamaño en píxeles. */
export function TextLabel(props: TextLabelProps) {
  const { text, color, borderColor, backgroundColor, fontSize } = props;
  const viewportHeight = useThree((state) => state.size.height);
  const fov = useThree((state) => (state.camera as PerspectiveCamera).fov);
  const invalidate = useThree((state) => state.invalidate);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    document.fonts.ready.then(() => setFontsReady(true));
  }, []);

  const label = useMemo(
    () => {
      const family = getComputedStyle(document.body).fontFamily;
      return drawLabel(props, family);
    },
    // Solo se vuelve a dibujar cuando cambia lo que se ve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, color, borderColor, backgroundColor, fontSize, fontsReady],
  );

  useEffect(() => {
    invalidate();
    return () => label.texture.dispose();
  }, [invalidate, label]);

  // Unidades de escena por píxel cuando no hay atenuación por distancia.
  const pixel = (2 * Math.tan((fov * Math.PI) / 360)) / viewportHeight;

  return (
    <sprite
      position={props.position}
      scale={[label.width * pixel, label.height * pixel, 1]}
      center={[0.5, 0.5 - (props.lift ?? 0)]}
      renderOrder={props.order}
      onClick={props.onClick}
    >
      <spriteMaterial
        key={label.texture.uuid}
        map={label.texture}
        sizeAttenuation={false}
        depthTest={false}
        transparent
        toneMapped={false}
      />
    </sprite>
  );
}
