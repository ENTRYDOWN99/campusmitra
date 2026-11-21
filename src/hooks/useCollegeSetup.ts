import { useState, useEffect, useMemo } from 'react';
import { dbService } from '../services/dbService';
import type { Department, Room, Subject, FacultyProfile, User, UserPermissions } from '../types';
import type { SetupStatus } from '../components/common/SetupIncompleteBanner';
import { useAuth } from '../context/AuthContext';

export const useCollegeSetup = () => {
  const { currentUser } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [facultyProfiles, setFacultyProfiles] = useState<FacultyProfile[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [permissions, setPermissions] = useState<UserPermissions[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Real-time onSnapshot subscriptions across all foundation collections
    const unsubDept = dbService.onCollectionSnapshot('departments', (docs) => {
      setDepartments(docs as Department[]);
    });

    const unsubRooms = dbService.onCollectionSnapshot('rooms', (docs) => {
      setRooms(docs as Room[]);
    });

    const unsubSubjects = dbService.onCollectionSnapshot('subjects', (docs) => {
      setSubjects(docs as Subject[]);
    });

    const unsubFaculty = dbService.onCollectionSnapshot('faculty_profiles', (docs) => {
      setFacultyProfiles(docs as FacultyProfile[]);
    });

    const unsubUsers = dbService.onCollectionSnapshot('users', (docs) => {
      setUsers(docs as User[]);
    });

    const unsubPermissions = dbService.onCollectionSnapshot('user_permissions', (docs) => {
      setPermissions(docs as UserPermissions[]);
      setLoading(false);
    });

    return () => {
      unsubDept();
      unsubRooms();
      unsubSubjects();
      unsubFaculty();
      unsubUsers();
      unsubPermissions();
    };
  }, []);

  const setupStatus: SetupStatus = useMemo(() => {
    const hasDepartments = departments.length > 0;
    const hasRooms = rooms.length > 0;
    const hasSubjects = subjects.length > 0;
    const hasFaculty = facultyProfiles.length > 0;
    const isComplete = hasDepartments && hasRooms && hasSubjects && hasFaculty;

    const missingItems: string[] = [];
    if (!hasDepartments) missingItems.push('Departments');
    if (!hasRooms) missingItems.push('Rooms / Cabins');
    if (!hasSubjects) missingItems.push('Subjects');
    if (!hasFaculty) missingItems.push('Faculty Profiles');

    return {
      hasDepartments,
      hasRooms,
      hasSubjects,
      hasFaculty,
      isComplete,
      missingItems,
    };
  }, [departments, rooms, subjects, facultyProfiles]);

  // CRUD for Departments
  const saveDepartment = async (dept: Omit<Department, 'createdAt' | 'updatedAt'>) => {
    const res = await dbService.setDocument('departments', dept.id, dept);
    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'SAVE_DEPARTMENT',
        'departments',
        dept.id,
        { code: dept.code, name: dept.name }
      );
    }
    return res;
  };

  const deleteDepartment = async (id: string) => {
    await dbService.deleteDocument('departments', id);
    if (currentUser) {
      await dbService.logAudit(currentUser, 'DELETE_DEPARTMENT', 'departments', id, { id });
    }
  };

  // CRUD for Rooms
  const saveRoom = async (room: Omit<Room, 'createdAt' | 'updatedAt'>) => {
    const res = await dbService.setDocument('rooms', room.id, room);
    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'SAVE_ROOM',
        'rooms',
        room.id,
        { roomNumber: room.roomNumber, type: room.type }
      );
    }
    return res;
  };

  const deleteRoom = async (id: string) => {
    await dbService.deleteDocument('rooms', id);
    if (currentUser) {
      await dbService.logAudit(currentUser, 'DELETE_ROOM', 'rooms', id, { id });
    }
  };

  // CRUD for Subjects
  const saveSubject = async (subject: Omit<Subject, 'createdAt' | 'updatedAt'>) => {
    const res = await dbService.setDocument('subjects', subject.id, subject);
    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'SAVE_SUBJECT',
        'subjects',
        subject.id,
        { code: subject.code, name: subject.name }
      );
    }
    return res;
  };

  const deleteSubject = async (id: string) => {
    await dbService.deleteDocument('subjects', id);
    if (currentUser) {
      await dbService.logAudit(currentUser, 'DELETE_SUBJECT', 'subjects', id, { id });
    }
  };

  // CRUD for Users
  const saveUser = async (user: Omit<User, 'createdAt' | 'updatedAt'>) => {
    const res = await dbService.setDocument('users', user.id, user);
    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'SAVE_USER',
        'users',
        user.id,
        { email: user.email, role: user.role }
      );
    }
    return res;
  };

  const deleteUser = async (id: string) => {
    await dbService.deleteDocument('users', id);
    if (currentUser) {
      await dbService.logAudit(currentUser, 'DELETE_USER', 'users', id, { id });
    }
  };

  // CRUD for Faculty Profiles
  const saveFacultyProfile = async (profile: Omit<FacultyProfile, 'createdAt' | 'updatedAt'>) => {
    const res = await dbService.setDocument('faculty_profiles', profile.id, profile);
    // Also create initial faculty status document
    await dbService.setDocument('faculty_status', profile.id, {
      id: profile.id,
      status: 'AVAILABLE',
      returnTime: 'Available now',
      locationText: 'Office Cabin',
      lastUpdatedBy: currentUser?.id || profile.id,
    });

    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'SAVE_FACULTY_PROFILE',
        'faculty_profiles',
        profile.id,
        { designation: profile.designation, cabinRoomId: profile.cabinRoomId }
      );
    }
    return res;
  };

  const deleteFacultyProfile = async (id: string) => {
    await dbService.deleteDocument('faculty_profiles', id);
    await dbService.deleteDocument('faculty_status', id);
    if (currentUser) {
      await dbService.logAudit(currentUser, 'DELETE_FACULTY_PROFILE', 'faculty_profiles', id, { id });
    }
  };

  // Save Module Permissions
  const savePermissions = async (userId: string, modules: UserPermissions['modules']) => {
    const res = await dbService.setDocument('user_permissions', userId, {
      id: userId,
      modules,
    });
    if (currentUser) {
      await dbService.logAudit(
        currentUser,
        'UPDATE_USER_PERMISSIONS',
        'user_permissions',
        userId,
        { modules }
      );
    }
    return res;
  };

  return {
    departments,
    rooms,
    subjects,
    facultyProfiles,
    users,
    permissions,
    setupStatus,
    loading,
    saveDepartment,
    deleteDepartment,
    saveRoom,
    deleteRoom,
    saveSubject,
    deleteSubject,
    saveUser,
    deleteUser,
    saveFacultyProfile,
    deleteFacultyProfile,
    savePermissions,
  };
};
