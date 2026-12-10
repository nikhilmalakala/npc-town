"""REST API endpoints for NPC Character Data Model CRUD, state, memory, and relationships."""

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_npc_repository
from app.repositories import NPCRepository
from app.schemas import (
    DynamicState,
    DynamicStateUpdate,
    MemoryAppendRequest,
    MemoryEntry,
    MemoryStore,
    MemoryUpdate,
    NPCCharacter,
    NPCCreate,
    NPCDeleteResponse,
    NPCUpdate,
    Relationship,
    RelationshipUpdate,
)

router = APIRouter(prefix="/npcs", tags=["NPCs"])


@router.post(
    "",
    response_model=NPCCharacter,
    status_code=status.HTTP_201_CREATED,
    summary="Create an NPC",
)
def create_npc(
    payload: NPCCreate,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCCharacter:
    """Create and persist a new NPC character record."""
    return repo.create(payload)


@router.get(
    "",
    response_model=list[NPCCharacter],
    status_code=status.HTTP_200_OK,
    summary="Retrieve all NPCs",
)
def list_npcs(
    skip: int = Query(default=0, ge=0, description="Number of records to skip."),
    limit: int = Query(default=100, ge=1, le=500, description="Maximum records to return."),
    species: str | None = Query(default=None, description="Optional species filter."),
    role: str | None = Query(default=None, description="Optional role filter."),
    is_active: bool | None = Query(default=None, description="Optional active status filter."),
    repo: NPCRepository = Depends(get_npc_repository),
) -> list[NPCCharacter]:
    """Retrieve all stored NPCs with optional filtering and pagination."""
    return repo.list_all(
        skip=skip,
        limit=limit,
        species=species,
        role=role,
        is_active=is_active,
    )


@router.get(
    "/{npc_id}",
    response_model=NPCCharacter,
    status_code=status.HTTP_200_OK,
    summary="Retrieve one NPC",
)
def get_npc(
    npc_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCCharacter:
    """Retrieve a single NPC by its unique ID."""
    return repo.get(npc_id)


@router.put(
    "/{npc_id}",
    response_model=NPCCharacter,
    status_code=status.HTTP_200_OK,
    summary="Update an NPC",
)
def update_npc(
    npc_id: str,
    payload: NPCUpdate,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCCharacter:
    """Replace an existing NPC's character data."""
    return repo.update(npc_id, payload)


@router.delete(
    "/{npc_id}",
    response_model=NPCDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete an NPC",
)
def delete_npc(
    npc_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCDeleteResponse:
    """Delete an NPC and its associated state, memories, and relationships."""
    repo.delete(npc_id)
    return NPCDeleteResponse(detail="NPC deleted successfully.", id=npc_id)


@router.patch(
    "/{npc_id}/state",
    response_model=DynamicState,
    status_code=status.HTTP_200_OK,
    summary="Update dynamic state",
)
def update_npc_state(
    npc_id: str,
    patch: DynamicStateUpdate,
    repo: NPCRepository = Depends(get_npc_repository),
) -> DynamicState:
    """Partially update an NPC's volatile dynamic state."""
    return repo.update_state(npc_id, patch)


@router.get(
    "/{npc_id}/memory",
    response_model=MemoryStore,
    status_code=status.HTTP_200_OK,
    summary="Retrieve NPC memories",
)
def get_npc_memory(
    npc_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> MemoryStore:
    """Retrieve all categorized memory buckets for an NPC."""
    return repo.get_memory(npc_id)


@router.post(
    "/{npc_id}/memory",
    response_model=MemoryEntry,
    status_code=status.HTTP_201_CREATED,
    summary="Append a memory entry",
)
def append_npc_memory(
    npc_id: str,
    request: MemoryAppendRequest,
    repo: NPCRepository = Depends(get_npc_repository),
) -> MemoryEntry:
    """Append a new memory entry to a specific NPC memory bucket."""
    return repo.append_memory(npc_id, request.memory_type, request.entry)


@router.patch(
    "/{npc_id}/memory/{memory_id}",
    response_model=MemoryEntry,
    status_code=status.HTTP_200_OK,
    summary="Update a memory entry",
)
def update_npc_memory(
    npc_id: str,
    memory_id: str,
    patch: MemoryUpdate,
    repo: NPCRepository = Depends(get_npc_repository),
) -> MemoryEntry:
    """Partially update an existing memory entry for an NPC."""
    return repo.update_memory(npc_id, memory_id, patch)


@router.delete(
    "/{npc_id}/memory/{memory_id}",
    response_model=NPCDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete a memory entry",
)
def delete_npc_memory(
    npc_id: str,
    memory_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCDeleteResponse:
    """Delete a specific memory entry from an NPC."""
    repo.delete_memory(npc_id, memory_id)
    return NPCDeleteResponse(detail="Memory entry deleted successfully.", id=memory_id)


@router.get(
    "/{npc_id}/relationships",
    response_model=list[Relationship],
    status_code=status.HTTP_200_OK,
    summary="Retrieve NPC relationships",
)
def get_npc_relationships(
    npc_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> list[Relationship]:
    """Retrieve all relationships associated with an NPC."""
    return repo.get_relationships(npc_id)


@router.post(
    "/{npc_id}/relationships",
    response_model=Relationship,
    status_code=status.HTTP_201_CREATED,
    summary="Create an NPC relationship",
)
def add_npc_relationship(
    npc_id: str,
    payload: Relationship,
    repo: NPCRepository = Depends(get_npc_repository),
) -> Relationship:
    """Add a new independently identifiable relationship to an NPC."""
    return repo.add_relationship(npc_id, payload)


@router.patch(
    "/{npc_id}/relationships/{relationship_id}",
    response_model=Relationship,
    status_code=status.HTTP_200_OK,
    summary="Update an NPC relationship",
)
def update_npc_relationship(
    npc_id: str,
    relationship_id: str,
    patch: RelationshipUpdate,
    repo: NPCRepository = Depends(get_npc_repository),
) -> Relationship:
    """Partially update an existing NPC relationship."""
    return repo.update_relationship(npc_id, relationship_id, patch)


@router.delete(
    "/{npc_id}/relationships/{relationship_id}",
    response_model=NPCDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete an NPC relationship",
)
def delete_npc_relationship(
    npc_id: str,
    relationship_id: str,
    repo: NPCRepository = Depends(get_npc_repository),
) -> NPCDeleteResponse:
    """Remove a specific relationship from an NPC."""
    repo.delete_relationship(npc_id, relationship_id)
    return NPCDeleteResponse(detail="Relationship deleted successfully.", id=relationship_id)

