"use client";

import React from "react";

interface Card3DProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  perspective?: number;
  scale?: number;
  glare?: boolean;
  disabled?: boolean;
}

/**
 * Taste-compliant interactive card wrapper.
 * Replaces distracting 3D mouse-tilt dancing animations with a quiet, refined 2px hover lift.
 */
export function Card3D({
  children,
  className = "",
  disabled = false,
  style,
  // Retained in interface for backwards compatibility without applying 3D transforms
  maxTilt: _maxTilt,
  perspective: _perspective,
  scale: _scale,
  glare: _glare,
  ...rest
}: Card3DProps) {
  return (
    <div
      className={`transition-all duration-200 ease-out ${
        disabled ? "" : "hover:-translate-y-0.5 hover:shadow-md"
      } ${className}`}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}
