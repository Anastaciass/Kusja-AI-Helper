import { useEffect, useRef, useState, type ComponentType } from 'react';
import { View } from 'react-native';
import { colors } from '../theme/theme';
import { StandInRenderer, type CharacterRendererProps } from './StandIn';
import { bundledKusjaModel } from './kusjaModel';

type StageProps = CharacterRendererProps & { source: number; onFailed: () => void };

/**
 * The GLB renderer. While assets/character/kusja.glb is absent, or if that
 * file fails to parse, this draws the labelled stand-in. The pipeline test
 * blob is never passed in here.
 */
export function KusjaRenderer(props: CharacterRendererProps) {
  const source = bundledKusjaModel();
  const [failed, setFailed] = useState(false);
  if (source == null || failed) return <StandInRenderer {...props} />;
  return <GltfGate source={source} onFailed={() => setFailed(true)} {...props} />;
}

function GltfGate(props: StageProps) {
  const [Stage, setStage] = useState<ComponentType<StageProps> | null>(null);
  const [importFailed, setImportFailed] = useState(false);
  const onFailedRef = useRef(props.onFailed);
  onFailedRef.current = props.onFailed;

  useEffect(() => {
    let live = true;
    import('./GltfCharacter')
      .then((mod) => {
        if (live) setStage(() => mod.GltfCharacter);
      })
      .catch(() => {
        if (live) setImportFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (importFailed) onFailedRef.current();
  }, [importFailed]);

  if (!Stage) {
    return <View style={{ width: props.size, height: props.size * 1.05, backgroundColor: colors.background }} />;
  }
  return <Stage {...props} />;
}
