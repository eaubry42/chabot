import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#176B87',
        tabBarInactiveTintColor: '#8A94A6',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
        tabBarStyle: {
          height: Platform.OS === 'web' ? 68 : 76,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: '#E6EAF0',
          backgroundColor: '#FFFFFF',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            index: focused ? 'grid' : 'grid-outline',
            stock: focused ? 'cube' : 'cube-outline',
            orders: focused ? 'receipt' : 'receipt-outline',
            settings: focused ? 'settings' : 'settings-outline',
          };
          const iconColor = typeof color === 'string' ? color : '#8A94A6';
          return <Ionicons name={icons[route.name]} size={size} color={iconColor} />;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Tableau de bord' }} />
      <Tabs.Screen name="stock" options={{ title: 'Stocks' }} />
      <Tabs.Screen name="orders" options={{ title: 'Commandes' }} />
      <Tabs.Screen name="settings" options={{ title: 'Paramètres' }} />
    </Tabs>
  );
}
