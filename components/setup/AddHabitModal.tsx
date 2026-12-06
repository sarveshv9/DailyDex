import React, { useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { themeTokens } from "../../constants/themeTokens";
import * as Haptics from "../../utils/haptics";
import { ActivityTemplate, CategoryKey } from "./stepPick/types";
import { TEMPLATES } from "./stepPick/templates";
import { CategoryTabs } from "./stepPick/CategoryTabs";
import { HabitRow } from "./stepPick/HabitRow";
import { CustomHabitSheet } from "./stepPick/CustomHabitSheet";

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
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={onClose}
        >
            <SafeAreaView
                style={[
                    styles.container,
                    { backgroundColor: theme.colors.background },
                ]}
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
                    <Pressable
                        onPress={() => {
                            Haptics.softAsync();
                            onClose();
                        }}
                        style={[
                            styles.doneBtn,
                            { backgroundColor: theme.colors.primary },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Done adding habits"
                    >
                        <Text
                            style={[
                                styles.doneBtnText,
                                {
                                    color: theme.colors.onPrimary,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            Done
                        </Text>
                    </Pressable>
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
                    <View
                        style={[
                            styles.searchBox,
                            {
                                backgroundColor: theme.colors.surfaceMuted,
                                borderColor: theme.colors.border,
                            },
                        ]}
                    >
                        <Ionicons
                            name="search-outline"
                            size={18}
                            color={theme.colors.textSecondary}
                            style={{ marginRight: 8 }}
                        />
                        <TextInput
                            style={[
                                styles.searchInput,
                                {
                                    color: theme.colors.text,
                                    fontFamily: theme.fonts.medium,
                                },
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
                    </View>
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

                    <Pressable
                        style={[
                            styles.customBtn,
                            {
                                borderColor: theme.colors.primary,
                                backgroundColor: theme.colors.primarySoft,
                            },
                        ]}
                        onPress={() => {
                            Haptics.selectionAsync();
                            setShowCustomSheet(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Create custom habit"
                    >
                        <Ionicons
                            name="add-circle-outline"
                            size={18}
                            color={theme.colors.primary}
                        />
                        <Text
                            style={[
                                styles.customBtnText,
                                {
                                    color: theme.colors.primary,
                                    fontFamily: theme.fonts.bold,
                                },
                            ]}
                        >
                            Create Custom Habit
                        </Text>
                    </Pressable>
                </ScrollView>

                <CustomHabitSheet
                    visible={showCustomSheet}
                    initialCategory={activeCategory}
                    initialName={searchQuery.trim()}
                    existingTemplates={allTemplates}
                    onClose={() => setShowCustomSheet(false)}
                    onSaveNew={handleSaveNewCustom}
                    onSelectExisting={handleSelectExistingCustom}
                />
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    title: {
        fontSize: 20,
    },
    subtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    doneBtn: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: themeTokens.borderRadius.md,
    },
    doneBtnText: {
        fontSize: 14,
    },
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 20,
        marginBottom: 10,
        paddingHorizontal: 12,
        height: 44,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
    },
    listContent: {
        paddingHorizontal: 20,
        paddingTop: 4,
        paddingBottom: 32,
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
    customBtn: {
        marginTop: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 48,
        borderRadius: themeTokens.borderRadius.md,
        borderWidth: 1,
        borderStyle: "dashed",
    },
    customBtnText: {
        fontSize: 14,
    },
});
