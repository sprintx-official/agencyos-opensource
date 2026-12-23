interface ChannelMember {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
}

export interface Channel {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  createdBy: { id: string; firstName: string; lastName: string } | null
  members: ChannelMember[]
}

export interface CreateChannelInput {
  name: string
  memberIds: string[]
}

export interface RenameChannelInput {
  name: string
}

export interface AddMembersInput {
  memberIds: string[]
}
