export default function EmptyState({ children, colSpan }) {
  const content = <div className="empty">{children}</div>;
  if (!colSpan) return content;
  return (
    <tr>
      <td colSpan={colSpan}>{content}</td>
    </tr>
  );
}
