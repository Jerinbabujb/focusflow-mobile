import React, { useEffect, useState } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  ActivityIndicator,
  Alert,
  TouchableOpacity
} from "react-native";
import { auth, db } from "../../firebaseConfig"; 
import { doc, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from "expo-router";

// Helper to color-code priority badges
const getPriorityStyles = (priority) => {
  switch (priority) {
    case 'P1': return { bg: '#FFEBEE', text: '#D32F2F' }; // Red
    case 'P2': return { bg: '#FFF3E0', text: '#F57C00' }; // Orange
    case 'P3': return { bg: '#E8F5E9', text: '#388E3C' }; // Green
    default:   return { bg: '#E3F2FD', text: '#1976D2' }; // Blue (Default)
  }
};

export default function Index() {
  const [historyTasks, setHistoryTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = auth.currentUser;

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!user) return; 
        
        const docRef = doc(db, "tasks", user.uid);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists() && docSnap.data().tasks) {
          const formattedTasks = docSnap.data().tasks.map(task => 
            typeof task === "string" ? { text: task, status: "pending", priority: "P2" } : task
          );
          
          const completedTasks = formattedTasks.filter(task => task.status === "completed");
          setHistoryTasks(completedTasks);
        }
      } catch (error) {
        Alert.alert("Error fetching history", error.message);
      } finally {
        setLoading(false); 
      }
    };
    
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading history...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header section updated for better alignment and an icon button */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="checkmark-done-circle" size={28} color="#4CAF50" />
          <Text style={styles.headerTitle}>Task History</Text>
        </View>
        <TouchableOpacity 
          style={styles.homeButton} 
          onPress={() => router.replace("/tabs")}
          activeOpacity={0.7}
        >
          <Ionicons name="home" size={20} color="#555" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {historyTasks.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={60} color="#D0D0D0" />
            <Text style={styles.emptyStateTitle}>It's quiet here</Text>
            <Text style={styles.emptyStateText}>No completed tasks found in your history.</Text>
          </View>
        ) : (
          historyTasks.map((task, index) => {
            const pStyle = getPriorityStyles(task.priority);
            
            return (
              <View key={index} style={styles.taskCard}>
                <View style={styles.taskContent}>
                  {/* Strikethrough text to visually signify completion */}
                  <Text style={styles.taskText}>{task.text}</Text>
                  
                  {task.priority && (
                    <View style={[styles.priorityBadge, { backgroundColor: pStyle.bg }]}>
                      <Text style={[styles.priorityText, { color: pStyle.text }]}>
                        {task.priority}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F6F9", // Slightly softer background
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F4F6F9",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#666",
    fontWeight: "500",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EBF0F5",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1F2937",
    marginLeft: 8,
    letterSpacing: 0.5,
  },
  homeButton: {
    backgroundColor: "#F3F4F6",
    padding: 10,
    borderRadius: 50,
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  taskCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    // Modern soft shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderLeftWidth: 5,
    borderLeftColor: "#4CAF50", 
  },
  taskContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  taskText: {
    fontSize: 16,
    color: "#9CA3AF", // Greyed out color for completed status
    flex: 1,
    marginRight: 12,
    textDecorationLine: "line-through", // Visual cue that it's done
    lineHeight: 22,
  },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 80,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#4B5563",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 15,
    color: "#9CA3AF",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 22,
  }
});