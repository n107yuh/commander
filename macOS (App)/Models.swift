//
//  Models.swift
//  Commander (macOS)
//

import Foundation
import SwiftData

// Commanders whose color identity is chosen by the player before each game.
let variableIdentityCommanderNames: Set<String> = [
    "the prismatic piper",
    "faceless one",
    "clara oswald"
]

// Names to proactively surface as autocomplete suggestions that Scryfall's live is:commander
// search wouldn't otherwise turn up while typing — covers both genuinely-not-yet-indexed cards
// and crossover printed/flavor names (Universes Beyond treatments, Secret Lair specials) that
// Scryfall's `name:` search operator doesn't match against (only the card's real Oracle name is
// searchable that way). Deliberately NOT "every card" — just specific ones the pod actually plays.
// Resolution itself doesn't need a manual mapping to the real name, though: ScryfallService.fetchCard
// uses Scryfall's *fuzzy* named-card lookup, which already searches printed/flavor names as well as
// the real name, so e.g. "Dhalsim, Pliable Pacifist" (really "Tadeas, Juniper Ascendant") and
// "Lightning, Lone Commando" (really "Isshin, Two Heavens as One") resolve correctly with zero
// per-card mapping — this list only affects whether they show up in the dropdown as you type.
let extraKnownCommanderNames: [String] = [
    "Dhalsim, Pliable Pacifist",
    "Lightning, Lone Commando"
]

@Model
final class Player {
    @Attribute(.unique) var name: String

    @Relationship(deleteRule: .nullify, inverse: \GameParticipant.player)
    var participations: [GameParticipant] = []

    init(name: String) {
        self.name = name
    }

    // 1v1 games (exactly 2 participants) are tracked as their own separate universe of
    // stats — see OneVOneView — and excluded from every "main" stat everywhere else
    // (standings, records, achievements). A game with no participants at all can't be
    // either, so it's excluded from both.
    var podParticipations: [GameParticipant] {
        participations.filter { ($0.game?.participants.count ?? 0) != 2 }
    }
    var oneVOneParticipations: [GameParticipant] {
        participations.filter { $0.game?.participants.count == 2 }
    }

    var wins: Int { podParticipations.filter { $0.didWin }.count }
    var losses: Int { podParticipations.filter { !$0.didWin }.count }
    var totalGames: Int { podParticipations.count }
    var winRate: Double {
        totalGames == 0 ? 0 : Double(wins) / Double(totalGames)
    }

    var wins1v1: Int { oneVOneParticipations.filter { $0.didWin }.count }
    var losses1v1: Int { oneVOneParticipations.filter { !$0.didWin }.count }
    var totalGames1v1: Int { oneVOneParticipations.count }
    var winRate1v1: Double {
        totalGames1v1 == 0 ? 0 : Double(wins1v1) / Double(totalGames1v1)
    }
}

@Model
final class MTGCommander {
    @Attribute(.unique) var name: String
    var colorIdentity: [String]?
    var imageURLs: [String]?

    @Relationship(deleteRule: .nullify, inverse: \GameParticipant.commander)
    var participations: [GameParticipant] = []

    @Relationship(deleteRule: .nullify, inverse: \GameParticipant.partnerCommander)
    var partnerParticipations: [GameParticipant] = []

    init(name: String, colorIdentity: [String]? = nil, imageURLs: [String]? = nil) {
        self.name = name
        self.colorIdentity = colorIdentity
        self.imageURLs = imageURLs
    }

    var allParticipations: [GameParticipant] {
        participations + partnerParticipations
    }

    // See Player.podParticipations/oneVOneParticipations — same 1v1 exclusion, mirrored here.
    var podParticipations: [GameParticipant] {
        allParticipations.filter { ($0.game?.participants.count ?? 0) != 2 }
    }
    var oneVOneParticipations: [GameParticipant] {
        allParticipations.filter { $0.game?.participants.count == 2 }
    }

    var wins: Int { podParticipations.filter { $0.didWin }.count }
    var losses: Int { podParticipations.filter { !$0.didWin }.count }
    var totalGames: Int { podParticipations.count }
    var winRate: Double {
        totalGames == 0 ? 0 : Double(wins) / Double(totalGames)
    }

    var wins1v1: Int { oneVOneParticipations.filter { $0.didWin }.count }
    var losses1v1: Int { oneVOneParticipations.filter { !$0.didWin }.count }
    var totalGames1v1: Int { oneVOneParticipations.count }
    var winRate1v1: Double {
        totalGames1v1 == 0 ? 0 : Double(wins1v1) / Double(totalGames1v1)
    }
}

@Model
final class Game {
    var date: Date
    var endTime: Date?
    var notes: String
    var isInPerson: Bool = true

    @Relationship(deleteRule: .cascade, inverse: \GameParticipant.game)
    var participants: [GameParticipant] = []

    init(date: Date = .now, endTime: Date? = nil, notes: String = "", isInPerson: Bool = true) {
        self.date = date
        self.endTime = endTime
        self.notes = notes
        self.isInPerson = isInPerson
    }

    var winner: GameParticipant? {
        winners.first
    }

    /// Everyone who won — more than one when the game ended in a tie for first.
    var winners: [GameParticipant] {
        participantsInFinishOrder.filter { $0.didWin }
    }

    /// Participants by placement, with tied players kept in the order they were entered.
    var participantsInFinishOrder: [GameParticipant] {
        participants.sorted { lhs, rhs in
            if lhs.placement != rhs.placement { return lhs.placement < rhs.placement }
            return lhs.finishOrder < rhs.finishOrder
        }
    }

    /// Whether `participant` shares their finishing place with someone else in this game.
    /// Placement 0 doubles as "not recorded" on games from before placements were tracked, so
    /// an unrecorded 0 only counts as a tie when the player actually won.
    func isTied(_ participant: GameParticipant) -> Bool {
        participants.contains { other in
            other !== participant
                && other.placement == participant.placement
                && other.didWin == participant.didWin
                && (participant.placement > 0 || participant.didWin)
        }
    }

    func containsCommander(_ commander: MTGCommander) -> Bool {
        let id = commander.persistentModelID
        return participants.contains { p in
            p.commander?.persistentModelID == id ||
            p.partnerCommander?.persistentModelID == id
        }
    }

    /// Every participant using `commander` — more than one when two players pilot the same
    /// commander in one game.
    func participants(withCommander commander: MTGCommander) -> [GameParticipant] {
        let id = commander.persistentModelID
        return participants.filter { p in
            p.commander?.persistentModelID == id ||
            p.partnerCommander?.persistentModelID == id
        }
    }

    func participant(withCommander commander: MTGCommander) -> GameParticipant? {
        let id = commander.persistentModelID
        return participants.first { p in
            p.commander?.persistentModelID == id ||
            p.partnerCommander?.persistentModelID == id
        }
    }
}

@Model
final class GameParticipant {
    var player: Player?
    var commander: MTGCommander?
    var partnerCommander: MTGCommander?
    var game: Game?
    var didWin: Bool
    var placement: Int = 0
    // 0-indexed starting turn order; -1 means not recorded for this participant.
    var turnOrder: Int = -1
    // Cards in the opening hand after mulligans. 7 = no mulligan.
    var openingHandSize: Int = 7
    // Per-game color identity override for commanders with variable identity (e.g. Prismatic Piper).
    var chosenColorIdentity: [String]?
    // Turns this player was actually in the game for — stops increasing once they're
    // eliminated, unlike a single game-wide turn count. 0 means not recorded; no backfill
    // needed since a participant who played at all took at least 1 turn.
    var turnsPlayed: Int = 0
    // Position in the finish order as entered (0 = top row). Tied players share a placement, so
    // this is what keeps them in the order they were listed in. Games saved before this existed
    // all read 0, which just leaves any ties in those games in their old arbitrary order.
    var finishOrder: Int = 0

    init(
        player: Player? = nil,
        commander: MTGCommander? = nil,
        partnerCommander: MTGCommander? = nil,
        didWin: Bool = false,
        placement: Int = 0,
        turnOrder: Int = -1,
        openingHandSize: Int = 7,
        chosenColorIdentity: [String]? = nil,
        turnsPlayed: Int = 0,
        finishOrder: Int = 0
    ) {
        self.player = player
        self.commander = commander
        self.partnerCommander = partnerCommander
        self.didWin = didWin
        self.placement = placement
        self.turnOrder = turnOrder
        self.openingHandSize = openingHandSize
        self.chosenColorIdentity = chosenColorIdentity
        self.turnsPlayed = turnsPlayed
        self.finishOrder = finishOrder
    }

    var commanders: [MTGCommander] {
        [commander, partnerCommander].compactMap { $0 }
    }
}

/// Turns a finish-ordered list's "tied with the row above" flags into 0-indexed placements using
/// standard competition ranking: two players tied for first both get placement 0 and the next
/// player gets placement 2 ("3rd"). The first row can't tie with anything above it.
func placementsForTies(_ tiedWithAbove: [Bool]) -> [Int] {
    var placements: [Int] = []
    for (index, tied) in tiedWithAbove.enumerated() {
        if index > 0 && tied, let previous = placements.last {
            placements.append(previous)
        } else {
            placements.append(index)
        }
    }
    return placements
}

enum PodStore {
    static func findOrCreatePlayer(named rawName: String, in context: ModelContext) -> Player? {
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return nil }
        if let all = try? context.fetch(FetchDescriptor<Player>()),
           let existing = all.first(where: { $0.name.caseInsensitiveCompare(name) == .orderedSame }) {
            return existing
        }
        let new = Player(name: name)
        context.insert(new)
        return new
    }

    /// Deletes any of the given players left with zero recorded games — e.g. a
    /// player only created for a since-deleted test game. Call after removing
    /// a game or editing a roster, passing the players who were on it before
    /// the change; anyone still at 0-0 afterward gets cleaned up automatically.
    static func pruneOrphanedPlayers(_ players: [Player], in context: ModelContext) {
        try? context.save()
        var seen = Set<PersistentIdentifier>()
        for player in players {
            guard seen.insert(player.persistentModelID).inserted else { continue }
            if player.participations.isEmpty {
                context.delete(player)
            }
        }
    }

    static func findOrCreateCommander(named rawName: String, in context: ModelContext) -> MTGCommander? {
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return nil }
        if let all = try? context.fetch(FetchDescriptor<MTGCommander>()),
           let existing = all.first(where: { $0.name.caseInsensitiveCompare(name) == .orderedSame }) {
            return existing
        }
        let new = MTGCommander(name: name)
        context.insert(new)
        return new
    }

    // SwiftData lightweight migration filled the added `turnOrder` column with 0
    // (Int's zero value) instead of the Swift default of -1, making every legacy
    // participant look like "Went First". A genuine game can have at most one
    // participant on turn 0, so any game where every participant is at 0 is
    // migration noise — reset those to -1 ("not set").
    static func backfillLegacyTurnOrders(in context: ModelContext) {
        guard let games = try? context.fetch(FetchDescriptor<Game>()) else { return }
        var didMutate = false
        for game in games {
            guard !game.participants.isEmpty else { continue }
            let allZero = game.participants.allSatisfy { $0.turnOrder == 0 }
            if allZero {
                for p in game.participants {
                    p.turnOrder = -1
                }
                didMutate = true
            }
        }
        if didMutate {
            try? context.save()
        }
    }

    // SwiftData lightweight migration fills new `openingHandSize` with 0,
    // but the real-world default is 7 (no mulligan). Backfill any zero values.
    static func backfillLegacyOpeningHands(in context: ModelContext) {
        guard let parts = try? context.fetch(FetchDescriptor<GameParticipant>()) else { return }
        var didMutate = false
        for p in parts where p.openingHandSize <= 0 {
            p.openingHandSize = 7
            didMutate = true
        }
        if didMutate {
            try? context.save()
        }
    }

    static func fetchMissingCardData(in context: ModelContext) async {
        let descriptor = FetchDescriptor<MTGCommander>()
        guard let all = try? context.fetch(descriptor) else { return }
        for commander in all where commander.colorIdentity == nil
            || commander.imageURLs == nil
            || commander.imageURLs?.isEmpty == true {
            guard let info = await ScryfallService.fetchCard(named: commander.name) else { continue }
            if commander.colorIdentity == nil {
                commander.colorIdentity = info.colorIdentity
            }
            if commander.imageURLs == nil || commander.imageURLs?.isEmpty == true {
                commander.imageURLs = info.imageURLs
            }
        }
    }
}
