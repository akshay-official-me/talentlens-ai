"use client";
import { Matrix } from "@/components/app/matrix";
import type { Role } from "@/lib/types";

export const Compare = ({ r }: { r: Role }) => <Matrix r={r} />;
