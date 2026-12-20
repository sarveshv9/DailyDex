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
import { useTheme } from "../../context/ThemeContext";
import { getSharedStyles } from "../../styles/shared";
import * as Haptics from "../../utils/haptics";
import { Button } from "../ui/Button";
import { ModalSheet } from "../ui/ModalSheet";
import { ActivityTemplate, CategoryKey } from "./stepPick/types";
import { TEMPLATES } from "./stepPick/templates";
import { CategoryTabs } from "./stepPick/CategoryTabs";
import { HabitRow } from "./stepPick/HabitRow";
import { CustomHabitSheet } from "./stepPick/CustomHabitSheet";
import { G2View } from "../ui/G2View";

interface AddHabitModalProps {
    visible: boolean;
    selectedTasks: string[];
    customActivities: ActivityTemplate[];
    onToggleTask: (task: string) => void;
    onAddCustom: (activity: ActivityTemplate) => void;
    onClose: () => void;
}

export function AddHabitModal({
    visible,
    selectedTasks,
    customActivities,
    onToggleTask,
    onAddCustom,
    onClose,
}: AddHabitModalProps) {
    const { theme } = useTheme();
    const shared = useMemo(() => getSharedStyles(theme), [theme]);
    const [activeCategory, setActiveCategory] = useState<CategoryKey>("morning");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showCustomSheet, setShowCustomSheet] = useState(false);

    const allTemplates = useMemo(
        () =>
            [...TEMPLATES, ...customActivities].filter(
                (t) =>
                    t.task.toLowerCase() !== "wake up" &&
                    t.task.toLowerCase() !== "sleep"
            ),
        [customActivities]
    );

    const filteredTemplates = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (q.length > 0) {
            return allTemplates.filter(
                (t) =>
                    t.task.toLowerCase().includes(q) ||
                    t.description.toLowerCase().includes(q)
            );
        }
        return allTemplates.filter((t) => t.category === activeCategory);
    }, [allTemplates, searchQuery, activeCategory]);

    const selectedLower = useMemo(
        () => new Set(selectedTasks.map((t) => t.toLowerCase().trim())),
        [selectedTasks]
    );

    const handleSaveNewCustom = (newHabit: ActivityTemplate) => {
        onAddCustom(newHabit);
        setActiveCategory(newHabit.category);
        setSearchQuery("");
        setIsSearchOpen(false);
    };

    const handleSelectExistingCustom = (task: string, cat: CategoryKey) => {
        if (!selectedLower.has(task.toLowerCase().trim())) {
            onToggleTask(task);
        }
        setActiveCategory(cat);
        setSearchQuery("");
        setIsSearchOpen(false);
    };

    return (
        <>
            <ModalSheet
                visible={visible}
                onClose={onClose}
                showCloseButton={false}
                contentContainerStyle={styles.sheetContainer}
            >
                {/* Header */}
                <View
                    style={[
                        styles.header,
                        { borderBottomColor: theme.colors.divider },
                    ]}
                >
                    <View style={{ flex: 1 }}>
                        <Text
                            style={[
                                styles.title,
                                {
                                    color: theme.colors.text,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            Add Habits
                        </Text>
                        <Text
                            style={[
                                styles.subtitle,
                                {
                                    color: theme.colors.textSecondary,
                                    fontFamily: theme.fonts.regular,
                                },
                            ]}
                        >
                            Tap any habit to add or remove it from your schedule.
                        </Text>
                    </View>
                    <Button
                        title="Done"
                        variant="primary"
                        size="sm"
                        onPress={onClose}
                    />
                </View>

                {/* Category Tabs + Search Toggle */}
                <CategoryTabs
                    activeCategory={activeCategory}
                    isSearchActive={searchQuery.trim().length > 0}
                    templates={allTemplates}
                    selected={selectedTasks}
                    onSelectCategory={(cat) => {
                        setActiveCategory(cat);
                        setSearchQuery("");
                    }}
                    onToggleSearch={() => {
                        setIsSearchOpen((prev) => !prev);
                        if (isSearchOpen) setSearchQuery("");
                    }}
                />

                {isSearchOpen && (
                    <G2View style={[shared.inputWrapper, styles.searchBox]}>
                        <Ionicons
                            name="search-outline"
                            size={18}
                            color={theme.colors.textSecondary}
                            style={{ marginRight: 8 }}
                        />
                        <TextInput
                            style={[
                                shared.textInput,
                                styles.searchInput,
                            ]}
                            placeholder="Search all habits…"
                            placeholderTextColor={theme.colors.textSecondary}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoFocus
                            returnKeyType="search"
                        />
                        {searchQuery.length > 0 && (
                            <Pressable
                                onPress={() => setSearchQuery("")}
                                hitSlop={10}
                            >
                                <Ionicons
                                    name="close-circle"
                                    size={18}
                                    color={theme.colors.textSecondary}
                                />
                            </Pressable>
                        )}
                    </G2View>
                )}

                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {filteredTemplates.length === 0 ? (
                        <View style={styles.emptyWrap}>
                            <Text
                                style={[
                                    styles.emptyText,
                                    {
                                        color: theme.colors.textSecondary,
                                        fontFamily: theme.fonts.medium,
                                    },
                                ]}
                            >
                                No match found. Create it as a custom habit below.
                            </Text>
                        </View>
                    ) : (
                        filteredTemplates.map((template) => (
                            <HabitRow
                                key={template.task}
                                template={template}
                                isSelected={selectedLower.has(
                                    template.task.toLowerCase().trim()
                                )}
                                onToggle={onToggleTask}
                            />
                        ))
                    )}

                    <View style={{ marginTop: 8 }}>
                        <Button
                            title="Create Custom Habit"
                            variant="secondary"
                            size="md"
                            fullWidth
                            icon={
                                <Ionicons
                                    name="add-circle-outline"
                                    size={18}
                                    color={theme.colors.primary}
                                />
                            }
                            onPress={() => {
                                Haptics.selectionAsync();
                                setShowCustomSheet(true);
                            }}
                        />
                    </View>
                </ScrollView>
            </ModalSheet>

            <CustomHabitSheet
                visible={showCustomSheet}
                initialCategory={activeCategory}
                initialName={searchQuery.trim()}
                existingTemplates={allTemplates}
                onClose={() => setShowCustomSheet(false)}
                onSaveNew={handleSaveNewCustom}
                onSelectExisting={handleSelectExistingCustom}
            />
        </>
    );
}

const styles = StyleSheet.create({
    sheetContainer: {
        height: "88%",
        paddingHorizontal: 0,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 20,
        paddingBottom: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    title: {
        fontSize: 20,
    },
    subtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    searchBox: {
        marginHorizontal: 20,
        marginBottom: 10,
        height: 48,
    },
    searchInput: {
        fontSize: 14,
    },
    listContent: {
        paddingHorizontal: 20,
        paddingTop: 4,
        paddingBottom: 24,
        gap: 8,
    },
    emptyWrap: {
        paddingVertical: 28,
        alignItems: "center",
    },
    emptyText: {
        fontSize: 14,
        textAlign: "center",
    },
});
