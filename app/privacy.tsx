import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { Theme } from '../styles/shared';
import * as Haptics from '../utils/haptics';

export default function PrivacyScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const { settings } = useSettings();
    const styles = useMemo(() => makeStyles(theme), [theme]);

    const handleBack = () => {
        if (settings.hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/(tabs)/profile');
        }
    };
    
    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
            <View style={styles.header}>
                <Pressable 
                    onPress={handleBack} 
                    style={({ pressed }) => [
                        styles.backBtn,
                        pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] }
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    hitSlop={8}
                >
                    <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
                </Pressable>
                <Text style={styles.title}>Privacy Policy</Text>
                <View style={styles.placeholder} />
            </View>
            <ScrollView 
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <Text style={styles.paragraph}>Last Updated: December 2026</Text>
                <Text style={styles.paragraph}>
                    Your privacy is important to us. This Privacy Policy explains how DailyDex collects, stores, and protects your information.
                </Text>
                
                <Text style={styles.heading}>1. Local-Only Data Storage</Text>
                <Text style={styles.paragraph}>
                    All your routine data, tasks, focus statistics, custom themes, and optional profile details (such as display name or bio) are stored locally in your browser or device storage (AsyncStorage / localStorage). DailyDex does not operate a backend server and does not transmit your personal routines or tasks to remote servers.
                </Text>
                
                <Text style={styles.heading}>2. Third-Party Services</Text>
                <Text style={styles.paragraph}>
                    When you search for or apply Pokémon-inspired themes, your browser fetches public Pokémon metadata and sprite images from PokéAPI (pokeapi.co) and GitHub (raw.githubusercontent.com). Those requests send standard web metadata (such as your IP address and browser user-agent) directly to those third-party services.
                </Text>

                <Text style={styles.heading}>3. Optional Device Permissions</Text>
                <Text style={styles.paragraph}>
                    If you enable them, notification permissions are used solely to remind you of your daily routines locally, and microphone/speech-recognition permissions are used only to convert your spoken routine into daily blocks on-device or via your browser&apos;s speech engine.
                </Text>

                <Text style={styles.heading}>4. Data Export &amp; Deletion</Text>
                <Text style={styles.paragraph}>
                    You can export a JSON copy of your data or permanently delete all locally stored app data at any time from the Profile tab using Backup or Reset &amp; Log Out → Full App Reset.
                </Text>

                <Text style={styles.heading}>5. Changes</Text>
                <Text style={styles.paragraph}>
                    We may update this Privacy Policy from time to time. Any changes will be reflected in this screen.
                </Text>

                <View style={{ height: 40 }} />
            </ScrollView>
        </SafeAreaView>
    );
}

const makeStyles = (theme: Theme) => StyleSheet.create({
    safeArea: { 
        flex: 1, 
        backgroundColor: theme.colors.background 
    },
    header: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        paddingHorizontal: theme.spacing.lg,
        paddingVertical: theme.spacing.md,
        borderBottomWidth: StyleSheet.hairlineWidth, 
        borderBottomColor: theme.colors.divider 
    },
    backBtn: { 
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    title: { 
        fontSize: 18, 
        fontFamily: theme.fonts.bold,
        color: theme.colors.text 
    },
    placeholder: { width: 40 },
    content: { 
        padding: theme.spacing.xl, 
        paddingBottom: 60 
    },
    heading: { 
        fontSize: 18, 
        fontFamily: theme.fonts.bold,
        color: theme.colors.primaryText,
        marginTop: 32, 
        marginBottom: 12 
    },
    paragraph: { 
        fontSize: 15, 
        fontFamily: theme.fonts.regular,
        color: theme.colors.textSecondary, 
        lineHeight: 24, 
        marginBottom: 16 
    },
});
