import React, { useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ActivityTemplate, CategoryKey } from "./types";
import { CATEGORIES } from "./CategoryTabs";
import { useTheme } from "../../../context/ThemeContext";
import { getSharedStyles } from "../../../styles/shared";
import { getRoutineIcon } from "../../../utils/utils";
import * as Haptics from "../../../utils/haptics";
import { Button } from "../../ui/Button";
import { ModalSheet } from "../../ui/ModalSheet";
import { G2View } from "../../ui/G2View";

const ICON_CHOICES = [
    "star",
    "sparkles",
    "meditate",
    "breathe",
    "journal",
    "yoga",
    "gym",
    "walk",
    "run",
    "water",
    "coffee",
    "breakfast",
    "read",
    "study",
    "deep_work",
    "draw",
    "music_practice",
    "cycling",
];

interface CustomHabitSheetProps {
    visible: boolean;
    initialCategory: CategoryKey;
    initialName?: string;
    existingTemplates: ActivityTemplate[];
    onClose: () => void;
    onSaveNew: (activity: ActivityTemplate) => void;
    onSelectExisting: (task: string, category: CategoryKey) => void;
}

interface CustomHabitContentProps {
    initialCategory?: CategoryKey;
    initialName?: string;
    existingTemplates: ActivityTemplate[];
    onClose: () => void;
    onSaveNew: (activity: ActivityTemplate) => void;
    onSelectExisting: (taskName: string, category: CategoryKey) => void;
}

function CustomHabitContent({
    initialCategory,
    initialName = "",
    existingTemplates,
    onClose,
    onSaveNew,
    onSelectExisting,
}: CustomHabitContentProps) {
    const { theme } = useTheme();
    const shared = useMemo(() => getSharedStyles(theme), [theme]);
    const [name, setName] = useState(initialName);
    const [category, setCategory] = useState<CategoryKey>(
        initialCategory || "morning"
    );
    const [selectedIcon, setSelectedIcon] = useState("star");

    const handleSave = () => {
        const trimmedName = name.trim();
        if (!trimmedName) return;

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Check for duplicates (case-insensitive)
        const duplicate = existingTemplates.find(
            (t) =>
                t.task.toLowerCase() === trimmedName.toLowerCase() &&
                t.category === category
        );

        if (duplicate) {
            onSelectExisting(duplicate.task, duplicate.category);
            onClose();
            return;
        }

        const newActivity: ActivityTemplate = {
            task: trimmedName,
            description: `Custom ritual: ${trimmedName}`,
            imageKey: selectedIcon,
            defaultTime: "09:00 AM",
            category: category,
            minutes: 15,
        };

        onSaveNew(newActivity);
        onClose();
    };

    return (
        <View style={styles.contentWrap}>
            {/* Name Input */}
            <Text style={shared.inputLabel}>HABIT NAME</Text>
            <G2View style={shared.inputWrapper}>
                <TextInput
                    style={shared.textInput}
                    placeholder="e.g. Cold Plunge, Read 1 chapter..."
                    placeholderTextColor={theme.colors.textSecondary}
                    value={name}
                    onChangeText={setName}
                    maxLength={32}
                    autoFocus
                    accessibilityLabel="Habit name"
                />
            </G2View>

            {/* Category Selector */}
            <Text style={[shared.inputLabel, { marginTop: 14 }]}>CATEGORY</Text>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryPillsRow}
            >
                {CATEGORIES.map((cat) => {
                    const isChosen = category === cat.key;
                    return (
                        <Pressable
                            key={cat.key}
                            onPress={() => {
                                Haptics.selectionAsync();
                                setCategory(cat.key);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Select category ${cat.label}`}
                            style={[
                                styles.categoryPill,
                                {
                                    backgroundColor: isChosen
                                        ? theme.colors.primary
                                        : theme.colors.surfaceMuted,
                                },
                            ]}
                        >
                            <Ionicons
                                name={cat.icon}
                                size={13}
                                color={
                                    isChosen
                                        ? theme.colors.onPrimary
                                        : theme.colors.textSecondary
                                }
                                style={{ marginRight: 5 }}
                            />
                            <Text
                                style={[
                                    styles.categoryPillText,
                                    {
                                        color: isChosen
                                            ? theme.colors.onPrimary
                                            : theme.colors.text,
                                        fontFamily: isChosen
                                            ? theme.fonts.bold
                                            : theme.fonts.medium,
                                    },
                                ]}
                            >
                                {cat.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            {/* Optional Icon Picker */}
            <Text style={[shared.inputLabel, { marginTop: 14 }]}>
                ICON (OPTIONAL)
            </Text>
            <View style={styles.iconsGrid}>
                {ICON_CHOICES.map((key) => {
                    const isSelected = selectedIcon === key;
                    return (
                        <Pressable
                            key={key}
                            onPress={() => {
                                Haptics.selectionAsync();
                                setSelectedIcon(key);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Select icon ${key}`}
                            style={[
                                styles.iconChoice,
                                {
                                    backgroundColor: isSelected
                                        ? theme.colors.primary
                                        : theme.colors.surfaceMuted,
                                },
                            ]}
                        >
                            <Ionicons
                                name={getRoutineIcon(key)}
                                size={18}
                                color={
                                    isSelected
                                        ? theme.colors.onPrimary
                                        : theme.colors.text
                                }
                            />
                        </Pressable>
                    );
                })}
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}>
                    <Button
                        title="Cancel"
                        variant="secondary"
                        size="lg"
                        fullWidth
                        onPress={onClose}
                    />
                </View>
                <View style={{ flex: 2 }}>
                    <Button
                        title="Add Habit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        disabled={name.trim().length === 0}
                        onPress={handleSave}
                    />
                </View>
            </View>
        </View>
    );
}

export function CustomHabitSheet({
    visible,
    initialCategory,
    initialName = "",
    existingTemplates,
    onClose,
    onSaveNew,
    onSelectExisting,
}: CustomHabitSheetProps) {
    return (
        <ModalSheet
            visible={visible}
            onClose={onClose}
            title="Create Custom Habit"
        >
            {visible && (
                <CustomHabitContent
                    initialCategory={initialCategory}
                    initialName={initialName}
                    existingTemplates={existingTemplates}
                    onClose={onClose}
                    onSaveNew={onSaveNew}
                    onSelectExisting={onSelectExisting}
                />
            )}
        </ModalSheet>
    );
}

const styles = StyleSheet.create({
    contentWrap: {
        paddingTop: 4,
        paddingBottom: 6,
    },
    categoryPillsRow: {
        gap: 8,
        paddingVertical: 2,
    },
    categoryPill: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 0,
        minHeight: 38,
    },
    categoryPillText: {
        fontSize: 12.5,
    },
    iconsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 9,
        marginTop: 4,
    },
    iconChoice: {
        width: 38,
        height: 38,
        borderRadius: 12,
        borderCurve: "continuous",
        borderWidth: 0,
        alignItems: "center",
        justifyContent: "center",
    },
    actionsRow: {
        flexDirection: "row",
        gap: 12,
        marginTop: 22,
    },
});
