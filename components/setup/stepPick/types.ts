import { Ionicons } from "@expo/vector-icons";

export type CategoryKey =
    | "morning"
    | "meals"
    | "fitness"
    | "productivity"
    | "mindfulness"
    | "creative"
    | "social"
    | "evening";

export interface CategoryDef {
    key: CategoryKey;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
}

export interface ActivityTemplate {
    task: string;
    description: string;
    imageKey: string;
    defaultTime: string;
    category: CategoryKey;
    minutes: number;
}

