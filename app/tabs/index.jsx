import React, { useEffect, useState } from "react";
import { 
  View, 
  Text, 
  TextInput, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  StatusBar,
  Platform,
  ActivityIndicator,
  Modal,
  LayoutAnimation,
  UIManager
} from "react-native";
import { signOut } from "firebase/auth";
import { auth, db } from "../../firebaseConfig"; 
import { useRootNavigationState, useRouter } from "expo-router";
import { doc, getDoc, setDoc, updateDoc, arrayUnion } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Notifications from 'expo-notifications'; 

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Set up how notifications should behave when the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList : true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function Index() {
  const [inputs, setInputs] = useState([{ text: "", priority: "P2", time:"" }]);
  const [name, setName] = useState("");
  const [tasks, setTasks] = useState([]); 
  const [isSaving, setIsSaving] = useState(false); 
  const [activeTaskIndex, setActiveTaskIndex] = useState(null); 
  
  // Real-time clock to auto-hide expired reminders
  const [currentTime, setCurrentTime] = useState(new Date());

  // --- EDITING STATES ---
  const [editingIndex, setEditingIndex] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [editingPriority, setEditingPriority] = useState("");
  const [editingRepeat, setEditingRepeat] = useState(false);

  // --- REMINDER STATES ---
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [reminderIndex, setReminderIndex] = useState(null);
  const [reminderDate, setReminderDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState('date');
  const [isAlarmEnabled, setIsAlarmEnabled] = useState(true); 

  // Global repeat state for task creation
  const [repeatTask, setRepeatTask] = useState(false);

  // Custom Modern Alert State
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: "", message: "", type: "info" });
  
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const user = auth.currentUser;
  
  const showAlert = (title, message, type = "info") => {
    setAlertConfig({ title, message, type });
    setAlertVisible(true);
  };

  useEffect(() => {
    // Update current time every minute to clear passed reminders
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Request Notification Permissions & Register Native Channels on Mount
    const requestPermissionsAndSetupChannels = async () => {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        console.log('Failed to get push token for push notification!');
        return;
      }

      // Create channels globally so Android OS knows how to behave when a notification is thrown
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('alarm-channel', {
          name: 'Task Alarms (Loud)',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 500, 250, 500, 250, 500],
          lightColor: '#6366F1',
          sound: 'default',
          bypassDnd: true,
        });

        await Notifications.setNotificationChannelAsync('reminder-channel', {
          name: 'Standard Reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: 'default',
        });
      }
    };
    
    requestPermissionsAndSetupChannels();

    const fetchData = async () => {
      if (!rootNavigationState?.key) return;
      try {
        if (user === null) {
          setTimeout(() => router.replace("/tabs/login"), 0);
          return;
        }
        if (user) {
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setName(docSnap.data().name);
          }
          
          const taskRef = doc(db, "tasks", user.uid);
          const taskSnap = await getDoc(taskRef);

          if (taskSnap.exists() && taskSnap.data().tasks) {
            const formattedTasks = taskSnap.data().tasks.map((task) =>
              typeof task === "string"
                ? { text: task, status: "pending", priority: "P2", time: new Date().toISOString(), repeat: false }
                : task
            );

            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);

            const endOfToday = new Date(startOfToday);
            endOfToday.setDate(endOfToday.getDate() + 1);
            endOfToday.setMilliseconds(endOfToday.getMilliseconds() - 1);

            const activeTasks = formattedTasks.filter((task) => {
              const contentDate = new Date(task.time);
              const isToday = contentDate >= startOfToday && contentDate <= endOfToday;
              const isBeforeToday = contentDate < startOfToday;
              const isCompleted = task.status === "completed";
            
              if (isToday) return true;
              if (isBeforeToday && !isCompleted) return true;
              return false;
            });

            const repeatTasks = formattedTasks.reduce((acc,task)=>{
              const contentDate = new Date(task.time);
               const isToday = contentDate >= startOfToday && contentDate <= endOfToday;
              const isBeforeToday = contentDate < startOfToday;
                if(task.repeat===true && !isToday && task.status==="completed"){
                  const taskCopy={...task}
                  taskCopy.time= new Date().toISOString();
                  taskCopy.status="pending";
                  acc.push(taskCopy);
    }
    return acc;
            },[])

            setTasks([...activeTasks,...repeatTasks] );
          }
        }
      } catch (error) {
        console.error("Error fetching data", error.message);
      }
    };
    fetchData();
  }, [rootNavigationState?.key, user]);

  const handleTextChange = (index, value) => {
    const updatedInputs = [...inputs];
    updatedInputs[index].text = value;
    setInputs(updatedInputs);
  };

  const handlePriorityChange = (index, selectedPriority) => {
    const updatedInputs = [...inputs];
    updatedInputs[index].priority = selectedPriority;
    setInputs(updatedInputs);
  };

  const handleRepeatToggle = async () => {
    setRepeatTask(!repeatTask);
    
  };

  const duplicateButton = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setInputs([...inputs, { text: "", priority: "P2", time: "" }]);
  };

  const removeInput = (indexToRemove) => {
    if (inputs.length > 1) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setInputs(inputs.filter((_, index) => index !== indexToRemove));
    }
  };

  const addTask = async () => {
    const validInputs = inputs.filter(item => item.text.trim() !== "");
    
    if (validInputs.length === 0) {
      showAlert("Hold on!", "Please enter at least one task.", "warning");
      return;
    }

    setIsSaving(true);

    try {
      const newTasksFormatted = validInputs.map(item => ({
        text: item.text.trim(),
        status: "pending",
        priority: item.priority,
        repeat: repeatTask,
        time: new Date().toISOString()
      }));
      
      await setDoc(doc(db, "tasks", user.uid), {
        tasks: arrayUnion(...newTasksFormatted), 
        lastUpdated: new Date().toISOString(),
      }, { merge: true });
      const updateTasks = [...tasks, ...newTasksFormatted];
      
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTasks(updateTasks);
      setInputs([{ text: "", priority: "P2", time:"" }]); 
      setRepeatTask(false); // Reset global repeat state
      showAlert("Success", `Saved ${validInputs.length} new tasks!`, "success");
    } catch (error) {
      showAlert("Error", error.message, "danger");
    } finally {
      setIsSaving(false);
    }
  };

  const toggleTaskStatus = async (index) => {
    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      
      updatedTasks[index].status = updatedTasks[index].status === "completed" ? "pending" : "completed";
      
      if (updatedTasks[index].status === "completed" && updatedTasks[index].notificationId) {
        await Notifications.cancelScheduledNotificationAsync(updatedTasks[index].notificationId);
      }

      await updateDoc(taskRef, { tasks: updatedTasks });
      setTasks(updatedTasks);
      
      if (updatedTasks[index].status === "completed") {
        showAlert("Great work!", "Task marked as completed.", "success");
      }
    } catch (error) {
      showAlert("Update Failed", error.message, "danger");
    }
  };

  // Dedicated function to toggle repeat on a saved task in Firestore
  const toggleSavedTaskRepeat = async (index) => {
    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      
      updatedTasks[index].repeat = !updatedTasks[index].repeat;

      await updateDoc(taskRef, { tasks: updatedTasks });
      setTasks(updatedTasks);
    } catch (error) {
      showAlert("Update Failed", error.message, "danger");
    }
  };

  const startEditing = (index, currentText, currentPriority, currentRepeat) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setEditingIndex(index);
    setEditingText(currentText);
    setEditingPriority(currentPriority || "P2");
    setEditingRepeat(currentRepeat || false);
    setActiveTaskIndex(null); 
  };

  const saveTaskEdit = async (index) => {
    if (editingText.trim() === "") {
      showAlert("Hold on!", "Task text cannot be empty.", "warning");
      return;
    }

    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      
      updatedTasks[index].text = editingText.trim();
      updatedTasks[index].priority = editingPriority;
      updatedTasks[index].repeat = editingRepeat;

      await updateDoc(taskRef, { tasks: updatedTasks });
      
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTasks(updatedTasks);
      setEditingIndex(null); 
    } catch (error) {
      showAlert("Update Failed", error.message, "danger");
    }
  };

  const deleteTasks = async (index) => {
    try {
      const deleteRef = doc(db, "tasks", user.uid);
      const currentTasks = [...tasks];
      
      if (currentTasks[index].notificationId) {
        await Notifications.cancelScheduledNotificationAsync(currentTasks[index].notificationId);
      }

      currentTasks.splice(index, 1);
      
      await updateDoc(deleteRef, { tasks: currentTasks });
      
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTasks(currentTasks);
      setActiveTaskIndex(null);
    } catch (error) {
      showAlert("Error deleting", error.message, "danger");
    }
  };

  // --- REMINDER LOGIC ---
  const openReminderModal = (index) => {
    setReminderIndex(index);
    const existingReminder = tasks[index].reminderTime ? new Date(tasks[index].reminderTime) : new Date();
    setReminderDate(existingReminder);
    setIsAlarmEnabled(tasks[index].isAlarm !== undefined ? tasks[index].isAlarm : true); 
    setReminderModalVisible(true);
    setActiveTaskIndex(null); 
  };

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (selectedDate) {
      setReminderDate(selectedDate);
    }
  };

  const triggerPicker = (mode) => {
    setPickerMode(mode);
    setShowPicker(true);
  };

  const saveReminder = async () => {
    if (reminderDate <= new Date()) {
      showAlert("Invalid Time", "Please select a future date and time.", "warning");
      return;
    }

    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      const task = updatedTasks[reminderIndex];

      if (task.notificationId) {
        await Notifications.cancelScheduledNotificationAsync(task.notificationId);
      }

      const now = new Date().getTime();
      const targetTime = reminderDate.getTime();
      const secondsToTrigger = Math.max(1, Math.floor((targetTime - now) / 1000));

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Task Reminder ⏰",
          body: task.text,
          sound: isAlarmEnabled ? true : false, 
          priority: isAlarmEnabled 
            ? Notifications.AndroidNotificationPriority.MAX 
            : Notifications.AndroidNotificationPriority.DEFAULT,
          badge: 1,
          data: { taskId: task.id || String(reminderIndex), customPayload: "alarm_triggered" },

          ...(Platform.OS === 'android' && {
            channelId: isAlarmEnabled ? 'alarm-channel' : 'reminder-channel', 
            vibrate: isAlarmEnabled ? [0, 500, 250, 500] : [0, 100], 
            sticky: isAlarmEnabled ? true : false, 
            color: '#6366F1', 
          }),

          ...(Platform.OS === 'ios' && {
            categoryIdentifier: 'reminder-actions', 
            subtitle: task.priority ? `${task.priority} Priority Task` : "Task", 
          }),
        },
        trigger: {
          type: 'timeInterval', 
          seconds: secondsToTrigger,
          repeats: false, 
        },
      });
      
      updatedTasks[reminderIndex].reminderTime = reminderDate.toISOString();
      updatedTasks[reminderIndex].isAlarm = isAlarmEnabled;
      updatedTasks[reminderIndex].notificationId = notificationId; 

      await updateDoc(taskRef, { tasks: updatedTasks });
      setTasks(updatedTasks);
      setReminderModalVisible(false);
      showAlert("Reminder Set", "You will be notified at the selected time.", "success");
    } catch (error) {
      showAlert("Error", "Failed to schedule reminder.", "danger");
      console.log(error);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      router.replace("/tabs/login");
    } catch (error) {
      showAlert("Logout Failed", error.message, "danger");
    }
  };

  const toggleTaskOptions = (index) => {
    if (editingIndex !== null) return; 
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveTaskIndex(activeTaskIndex === index ? null : index);
  };

  const getPriorityStyle = (pLevel) => {
    switch(pLevel) {
      case "P1": return { text: "#EF4444", bg: "#FEE2E2", border: "#FCA5A5" };
      case "P3": return { text: "#3B82F6", bg: "#DBEAFE", border: "#93C5FD" };
      default: return { text: "#F59E0B", bg: "#FEF3C7", border: "#FCD34D" }; 
    }
  };

  const gotoHistory = () => {
    router.replace("/tabs/history");
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F6F9" />
      
      {/* Alert Popups */}
      <Modal animationType="fade" transparent={true} visible={alertVisible} onRequestClose={() => setAlertVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[
              styles.modalIconContainer, 
              alertConfig.type === "success" && { backgroundColor: "#DCFCE7" },
              alertConfig.type === "danger" && { backgroundColor: "#FEE2E2" },
              alertConfig.type === "warning" && { backgroundColor: "#FEF3C7" },
            ]}>
              <Ionicons 
                name={alertConfig.type === "success" ? "checkmark-circle" : alertConfig.type === "danger" ? "alert-circle" : "warning"} 
                size={32} 
                color={alertConfig.type === "success" ? "#16A34A" : alertConfig.type === "danger" ? "#DC2626" : "#D97706"} 
              />
            </View>
            <Text style={styles.modalTitle}>{alertConfig.title}</Text>
            <Text style={styles.modalMessage}>{alertConfig.message}</Text>
            <TouchableOpacity 
              style={[
                styles.modalButton,
                alertConfig.type === "success" && { backgroundColor: "#16A34A" },
                alertConfig.type === "danger" && { backgroundColor: "#DC2626" },
                alertConfig.type === "warning" && { backgroundColor: "#D97706" },
              ]} 
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.modalButtonText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Reminder Picker Modal */}
      <Modal animationType="fade" transparent={true} visible={reminderModalVisible} onRequestClose={() => setReminderModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[styles.modalIconContainer, { backgroundColor: "#EEF2FF" }]}>
              <Ionicons name="notifications" size={32} color="#6366F1" />
            </View>
            <Text style={styles.modalTitle}>Set Reminder</Text>
            <Text style={styles.modalMessage}>When would you like to be notified?</Text>

            <View style={styles.dateTimeContainer}>
              <TouchableOpacity style={styles.dateTimeButton} onPress={() => triggerPicker('date')}>
                <Ionicons name="calendar" size={20} color="#64748B" />
                <Text style={styles.dateTimeText}>{reminderDate.toLocaleDateString()}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.dateTimeButton} onPress={() => triggerPicker('time')}>
                <Ionicons name="time" size={20} color="#64748B" />
                <Text style={styles.dateTimeText}>
                  {reminderDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </TouchableOpacity>
            </View>

            {(showPicker || Platform.OS === 'ios') && (
              <DateTimePicker
                value={reminderDate}
                mode={pickerMode}
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
                style={Platform.OS === 'ios' ? { width: '100%', marginBottom: 10 } : {}}
              />
            )}

            <View style={styles.editControlsContainerModal}>
              <TouchableOpacity style={[styles.inlineActionBtn, styles.cancelBtn, { flex: 1 }]} onPress={() => setReminderModalVisible(false)}>
                <Text style={[styles.cancelBtnText, { textAlign: 'center' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.inlineActionBtn, styles.saveBtn, { flex: 1 }]} onPress={saveReminder}>
                <Text style={[styles.saveBtnText, { textAlign: 'center' }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        {/* Refined Header Section */}
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.heading}>{name || "Focus Flow"}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={gotoHistory} style={styles.iconButton} activeOpacity={0.7}>
              <Ionicons name="time" size={20} color="#64748B" />
            </TouchableOpacity>
            <TouchableOpacity onPress={logout} style={styles.iconButtonLogout} activeOpacity={0.7}>
              <Ionicons name="log-out" size={20} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Task Input Card */}
        <View style={styles.inputCard}>
          <Text style={styles.cardLabel}>Create Tasks</Text>
          
          <View style={styles.card}>
            {inputs.map((inputItem, index) => (
              <View key={index} style={styles.inputRowContainer}>
                <View style={styles.inputWrapper}>
                  <View style={styles.numberBadge}>
                    <Text style={styles.numberText}>{index + 1}</Text>
                  </View>

                  <TextInput 
                    style={styles.input}
                    placeholder="What needs to be done?"
                    placeholderTextColor="#94A3B8"
                    value={inputItem.text}
                    onChangeText={(value) => handleTextChange(index, value)}
                    cursorColor="#6366F1"
                    editable={!isSaving}
                  />

                  {inputs.length > 1 ? (
                    <TouchableOpacity style={styles.removeButton} onPress={() => removeInput(index)} disabled={isSaving}>
                      <Ionicons name="close-circle" size={22} color={isSaving ? "#E2E8F0" : "#CBD5E1"} />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.removeButtonPlaceholder} />
                  )}
                </View>

                {/* Priority Selector Pill Row */}
                <View style={styles.prioritySelectorRow}>
                  <View style={styles.priorityControlsLeft}>
                    <Text style={styles.priorityLabel}>Priority</Text>
                    <View style={styles.pillContainer}>
                      {["P1", "P2", "P3"].map((pLevel) => {
                        const colors = getPriorityStyle(pLevel);
                        const isSelected = inputItem.priority === pLevel;
                        return (
                          <TouchableOpacity
                            key={pLevel}
                            onPress={() => handlePriorityChange(index, pLevel)}
                            disabled={isSaving}
                            style={[
                              styles.priorityPill,
                              isSelected ? { backgroundColor: colors.bg, borderColor: colors.border } : styles.priorityPillUnselected
                            ]}
                          >
                            <Text style={[styles.priorityPillText, isSelected ? { color: colors.text } : { color: "#94A3B8" }]}>
                              {pLevel}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  
                  {/* Global Repeat Toggle for New Tasks */}
                  <TouchableOpacity 
                    style={[styles.repeatToggleBtn, repeatTask && styles.repeatToggleBtnActive]} 
                    onPress={handleRepeatToggle}
                    disabled={isSaving}
                  >
                    <Ionicons 
                      name="repeat" 
                      size={18} 
                      color={repeatTask ? "#6366F1" : "#94A3B8"} 
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          <TouchableOpacity style={[styles.addMoreButton, isSaving && { opacity: 0.5 }]} onPress={duplicateButton} disabled={isSaving} activeOpacity={0.6}>
            <Ionicons name="add-circle" size={20} color="#6366F1"/>
            <Text style={styles.addMoreText}>Add another task</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.submitButton, isSaving && styles.submitButtonDisabled]} onPress={addTask} disabled={isSaving} activeOpacity={0.8}>
            {isSaving ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Saving...</Text>
              </>
            ) : (
              <>
                <Text style={styles.submitButtonText}>Save Tasks</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Schedule</Text>
          <View style={styles.badgeCount}>
            <Text style={styles.badgeText}>{tasks.filter(t => t.status !== 'completed').length} left</Text>
          </View>
        </View>
        
        {/* Render Saved Tasks */}
        <View style={styles.tasksContainer}>
          {tasks.length > 0 ? (
            tasks.map((task, index) => {
              const badgeColors = getPriorityStyle(task.priority || "P2");
              const isEditingThisRow = editingIndex === index;
              
              // Validate if the reminder is still in the future relative to currentTime
              const isReminderValid = task.reminderTime && new Date(task.reminderTime) > currentTime;

              return (
                <View key={index} style={[styles.taskWrapperBlock, task.status === "completed" && styles.taskCompletedBlock]}>
                  
                  <TouchableOpacity 
                    style={[styles.savedTaskCard, isEditingThisRow && styles.savedTaskCardEditing]} 
                    onPress={() => toggleTaskOptions(index)} 
                    activeOpacity={isEditingThisRow ? 1 : 0.7}
                  >
                    <TouchableOpacity 
                      onPress={() => !isEditingThisRow && toggleTaskStatus(index)} 
                      hitSlop={{top: 15, bottom: 15, left: 15, right: 15}}
                      disabled={isEditingThisRow}
                    >
                      <Ionicons 
                        name={task.status === "completed" ? "checkmark-circle" : "ellipse-outline"} 
                        size={26} 
                        color={task.status === "completed" ? "#10B981" : "#CBD5E1"} 
                        style={styles.taskIcon} 
                      />
                    </TouchableOpacity>
                    

                    {isEditingThisRow ? (
                      <View style={styles.inlineEditFormContainer}>
                        <TextInput
                          style={styles.inlineEditInput}
                          value={editingText}
                          onChangeText={setEditingText}
                          autoFocus={true}
                          cursorColor="#6366F1"
                        />
                        <View style={styles.inlinePriorityRow}>
                          <View style={styles.priorityControlsLeft}>
                            <Text style={styles.inlinePriorityLabel}>Priority:</Text>
                            <View style={styles.pillContainer}>
                              {["P1", "P2", "P3"].map((pLevel) => {
                                const colors = getPriorityStyle(pLevel);
                                const isSelected = editingPriority === pLevel; 
                                return (
                                  <TouchableOpacity
                                    key={pLevel}
                                    onPress={() => setEditingPriority(pLevel)}
                                    style={[
                                      styles.priorityPill,
                                      isSelected ? { backgroundColor: colors.bg, borderColor: colors.border } : styles.priorityPillUnselected
                                    ]}
                                  >
                                    <Text style={[styles.priorityPillText, isSelected ? { color: colors.text } : { color: "#94A3B8" }]}>
                                      {pLevel}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>
                          <TouchableOpacity 
                            style={[styles.repeatToggleBtn, editingRepeat && styles.repeatToggleBtnActive]} 
                            onPress={() => setEditingRepeat(!editingRepeat)}
                          >
                            <Ionicons name="repeat" size={18} color={editingRepeat ? "#6366F1" : "#94A3B8"} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.savedTaskText, task.status === "completed" && styles.savedTaskTextCompleted]}>
                          {task.text}
                        </Text>
                        
                        {/* Only render reminder info if it hasn't expired */}
                        {isReminderValid && task.status !== "completed" && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                            <Ionicons name={task.isAlarm ? "notifications" : "notifications-off"} size={12} color={task.isAlarm ? "#6366F1" : "#94A3B8"} />
                            <Text style={{ fontSize: 11, color: "#64748B", marginLeft: 4 }}>
                              {new Date(task.reminderTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}

                    {!isEditingThisRow && task.status !== "completed" && (
                      <View style={styles.badgesRightContainer}>
                        {task.repeat && (
                           <View style={[styles.savedPriorityBadge, { backgroundColor: "#EEF2FF", marginRight: 6 }]}>
                             <Ionicons name="repeat" size={12} color="#6366F1" />
                           </View>
                        )}
                        <View style={[styles.savedPriorityBadge, { backgroundColor: badgeColors.bg }]}>
                          <Text style={[styles.savedPriorityText, { color: badgeColors.text }]}>{task.priority || "P2"}</Text>
                        </View>
                      </View>
                    )}

                    {!isEditingThisRow && (
                      <Ionicons name={activeTaskIndex === index ? "chevron-up" : "chevron-down"} size={20} color="#CBD5E1" />
                    )}
                  </TouchableOpacity>

                  {/* Options Panel (No Labels, Centered Icons) */}
                  {isEditingThisRow ? (
                    <View style={styles.editControlsContainer}>
                      <TouchableOpacity style={[styles.inlineActionBtn, styles.cancelBtn]} onPress={() => setEditingIndex(null)}>
                        <Text style={styles.cancelBtnText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.inlineActionBtn, styles.saveBtn]} onPress={() => saveTaskEdit(index)}>
                        <Text style={styles.saveBtnText}>Save</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    activeTaskIndex === index && (
                      <View style={styles.optionsContainer}>
                        <TouchableOpacity style={[styles.optionItem, task.status === "completed" && { backgroundColor: '#FEF3C7' }]} onPress={() => toggleTaskStatus(index)}>
                          <Ionicons 
                            name={task.status === "completed" ? "refresh" : "checkmark"} 
                            size={24} 
                            color={task.status === "completed" ? "#D97706" : "#10B981"} 
                          />
                        </TouchableOpacity>
                        
                        {/* Task-specific repeat toggle */}
                        <TouchableOpacity style={[styles.optionItem, task.repeat && { backgroundColor: '#EEF2FF' }]} onPress={() => toggleSavedTaskRepeat(index)}>
                          <Ionicons name="repeat" size={24} color={task.repeat ? "#6366F1" : "#475569"} />
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.optionItem} onPress={() => startEditing(index, task.text, task.priority, task.repeat)}>
                          <Ionicons name="pencil" size={24} color="#475569" />
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.optionItem} onPress={() => openReminderModal(index)}>
                          <Ionicons name="notifications-outline" size={24} color="#475569" />
                        </TouchableOpacity>

                        <TouchableOpacity style={[styles.optionItem, styles.deleteOption]} onPress={() => deleteTasks(index)}>
                          <Ionicons name="trash" size={24} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )
                  )}
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="cafe-outline" size={36} color="#6366F1" />
              </View>
              <Text style={styles.emptyTitle}>You're all caught up!</Text>
              <Text style={styles.emptyText}>Add some tasks above to kickstart your productivity today.</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F6F9", 
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 24, 
    marginBottom: 30,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    gap: 10,
  },
  greeting: {
    fontSize: 15,
    color: "#64748B",
    fontWeight: "600",
    marginBottom: 2,
  },
  heading: {
    fontSize: 30,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  iconButton: {
    backgroundColor: "#FFFFFF",
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconButtonLogout: {
    backgroundColor: "#FEF2F2",
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  inputCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 24,
    marginBottom: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 16,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  card: {
    gap: 16,
  },
  inputRowContainer: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    padding: 14,
    gap: 12,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
  },
  numberBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  numberText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6366F1",
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: "#0F172A",
    fontWeight: "500",
  },
  removeButton: {
    padding: 4,
  },
  removeButtonPlaceholder: {
    width: 30, 
  },
  prioritySelectorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
  },
  priorityControlsLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  priorityLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
    marginRight: 10,
  },
  pillContainer: {
    flexDirection: "row",
    gap: 8,
  },
  priorityPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  priorityPillUnselected: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E2E8F0",
  },
  priorityPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  repeatToggleBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  repeatToggleBtnActive: {
    backgroundColor: "#EEF2FF",
    borderColor: "#C7D2FE",
  },
  addMoreButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#F5F3FF",
    alignSelf: "flex-start",
  },
  addMoreText: {
    color: "#6366F1",
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 6,
  },
  submitButton: {
    backgroundColor: "#6366F1",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: "#A5B4FC",
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  badgeCount: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: "#475569",
    fontWeight: "700",
    fontSize: 12,
  },
  tasksContainer: {
    gap: 14,
  },
  taskWrapperBlock: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  taskCompletedBlock: {
    borderColor: "#D1FAE5",
    backgroundColor: "#F8FAFC",
  },
  savedTaskCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
  },
  savedTaskCardEditing: {
    alignItems: "flex-start",
  },
  taskIcon: {
    marginRight: 14,
  },
  savedTaskText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: "#1E293B",
    lineHeight: 22,
  },
  inlineEditFormContainer: {
    flex: 1,
    gap: 14,
    paddingRight: 4,
  },
  inlineEditInput: {
    fontSize: 16,
    fontWeight: "500",
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    width: "100%",
  },
  inlinePriorityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inlinePriorityLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
    marginRight: 10,
  },
  savedTaskTextCompleted: {
    color: "#94A3B8",
    textDecorationLine: "line-through",
  },
  badgesRightContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 12,
  },
  savedPriorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  savedPriorityText: {
    fontSize: 11,
    fontWeight: "800",
  },
  optionsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#F8FAFC",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  editControlsContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#F8FAFC",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  editControlsContainerModal: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    width: "100%",
    marginTop: 10,
  },
  inlineActionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  saveBtn: {
    backgroundColor: "#6366F1",
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cancelBtn: {
    backgroundColor: "#E2E8F0",
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  optionItem: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  deleteOption: {
    backgroundColor: "#FEF2F2",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    marginTop: 10,
  },
  emptyIconContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    color: "#0F172A",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  emptyText: {
    color: "#64748B",
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 320,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 15,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  modalButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#6366F1",
    alignItems: "center",
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  dateTimeContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 16,
  },
  dateTimeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  }
});