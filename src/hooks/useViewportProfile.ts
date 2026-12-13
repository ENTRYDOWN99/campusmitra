import { useEffect, useState } from 'react';

export type WidthTier = 'compact' | 'standard' | 'large' | 'tablet' | 'desktop';
export type HeightTier = 'short' | 'regular' | 'tall';

export interface ViewportProfile {
  width: number;
  height: number;
  widthTier: WidthTier;
  heightTier: HeightTier;
  isPhone: boolean;
  isLandscapePhone: boolean;
  isKeyboardOpen: boolean;
}

function computeProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      width: 390,
      height: 844,
      widthTier: 'standard',
      heightTier: 'tall',
      isPhone: true,
      isLandscapePhone: false,
      isKeyboardOpen: false,
    };
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const layoutHeight = window.innerHeight || height;

  const widthTier: WidthTier =
    width <= 360
      ? 'compact'
      : width <= 414
      ? 'standard'
      : width < 640
      ? 'large'
      : width < 1024
      ? 'tablet'
      : 'desktop';

  const heightTier: HeightTier =
    height <= 640 ? 'short' : height <= 780 ? 'regular' : 'tall';

  const isPhone = width < 640;
  const isLandscapePhone = width > height && height <= 520;
  const isKeyboardOpen =
    width < 1024 && vv ? vv.height < layoutHeight * 0.78 : false;

  return {
    width,
    height,
    widthTier,
    heightTier,
    isPhone,
    isLandscapePhone,
    isKeyboardOpen,
  };
}

function applyRootAttributes(profile: ViewportProfile) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.phoneWidth = profile.widthTier;
  root.dataset.phoneHeight = profile.heightTier;
  root.dataset.landscapePhone = profile.isLandscapePhone ? 'true' : 'false';
  root.dataset.keyboardOpen = profile.isKeyboardOpen ? 'true' : 'false';
  root.style.setProperty('--app-dvh', `${profile.height}px`);
}

export function useViewportProfile(syncRoot = false): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => computeProfile());

  useEffect(() => {
    const update = () => {
      const next = computeProfile();
      if (syncRoot) {
        applyRootAttributes(next);
      }
      setProfile((prev) => {
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.widthTier === next.widthTier &&
          prev.heightTier === next.heightTier &&
          prev.isLandscapePhone === next.isLandscapePhone &&
          prev.isKeyboardOpen === next.isKeyboardOpen
        ) {
          return prev;
        }
        return next;
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [syncRoot]);

  return profile;
}
