import React from 'react';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

export interface ExamIllustrationProps {
  width?: number;
  height?: number;
}

export function ExamOverviewIllustration({
  width = 220,
  height = 160,
}: ExamIllustrationProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 220 160" fill="none">
      <Defs>
        <LinearGradient id="examOvBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ECFDF5" />
          <Stop offset="1" stopColor="#F0FDF4" />
        </LinearGradient>
        <LinearGradient id="examOvShield" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#32C982" />
          <Stop offset="1" stopColor="#00875F" />
        </LinearGradient>
      </Defs>

      {/* Soft ambient ellipse */}
      <Circle cx="110" cy="84" r="66" fill="url(#examOvBg)" />

      {/* Indian food business owner */}
      <Path
        d="M44 134 C44 106 66 94 86 94 C106 94 126 106 126 134 Z"
        fill="#00875F"
      />
      {/* Apron */}
      <Path
        d="M66 96 L104 96 L108 134 L62 134 Z"
        fill="#FFFFFF"
        stroke="#D1FAE5"
        strokeWidth="1.5"
      />
      {/* Neck & face */}
      <Rect x="79" y="76" width="12" height="16" rx="6" fill="#D99B6C" />
      <Circle cx="85" cy="59" r="20" fill="#E3A87C" />
      {/* Hair / cap */}
      <Path
        d="M65 55 C65 40 75 34 85 34 C95 34 105 40 105 55 C98 48 72 48 65 55 Z"
        fill="#17231E"
      />
      {/* Hygienic chef/vendor cap */}
      <Path
        d="M67 43 C67 34 75 29 85 29 C95 29 103 34 103 43 Z"
        fill="#FFFFFF"
        stroke="#00875F"
        strokeWidth="1.8"
      />
      {/* Confident smile & eyes */}
      <Circle cx="78" cy="59" r="2" fill="#17231E" />
      <Circle cx="92" cy="59" r="2" fill="#17231E" />
      <Path
        d="M79 66 C82 70 88 70 91 66"
        stroke="#17231E"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Smartphone in hand */}
      <Rect
        x="114"
        y="52"
        width="44"
        height="76"
        rx="10"
        fill="#17231E"
      />
      <Rect x="118" y="57" width="36" height="66" rx="6" fill="#FFFFFF" />
      {/* Checklist lines inside phone */}
      <Circle cx="126" cy="70" r="3.5" fill="#00875F" />
      <Rect x="133" y="68" width="16" height="3.5" rx="1.75" fill="#CBD5E1" />
      <Circle cx="126" cy="83" r="3.5" fill="#00875F" />
      <Rect x="133" y="81" width="14" height="3.5" rx="1.75" fill="#CBD5E1" />
      <Circle cx="126" cy="96" r="3.5" fill="#32C982" />
      <Rect x="133" y="94" width="16" height="3.5" rx="1.75" fill="#CBD5E1" />
      <Rect x="124" y="108" width="24" height="7" rx="3.5" fill="#00875F" />

      {/* Knowledge shield badge */}
      <Path
        d="M166 36 L186 43 V57 C186 68 177 76 166 80 C155 76 146 68 146 57 V43 L166 36 Z"
        fill="url(#examOvShield)"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      <Path
        d="M159 57 L164 62 L174 51"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Subtle food safety accents (leaf & citrus) */}
      <Circle cx="36" cy="80" r="10" fill="#FF9F43" />
      <Path
        d="M36 70 C39 65 45 65 46 69 C42 71 39 71 36 70 Z"
        fill="#32C982"
      />
      <Path
        d="M174 114 C182 106 194 108 194 118 C186 122 178 120 174 114 Z"
        fill="#32C982"
      />
    </Svg>
  );
}
